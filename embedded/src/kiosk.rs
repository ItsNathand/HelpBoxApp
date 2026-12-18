use super::{create_box_call, Client, Duration, Error};
use std::{fs, io, path::PathBuf, process::Command};
use tiny_http::{Header, Method, Request, Response, Server};

macro_rules! asset {
    ($path:literal) => {
        include_bytes!(concat!("../../cloud/", $path))
    };
}

fn header(request: &Request, name: &'static str) -> Option<String> {
    request
        .headers()
        .iter()
        .find(|h| h.field.equiv(name))
        .map(|h| h.value.to_string())
}

fn serve(
    request: Request,
    host: &str,
    sdk: &[u8],
    client: &Client,
    api_url: &str,
) -> io::Result<()> {
    let origin = format!("http://{host}");
    let session;
    let (status, mime, body): (u16, _, &[u8]) = match (request.method(), request.url()) {
        _ if header(&request, "Host").as_deref() != Some(host) => (403, "text/plain", b"Forbidden"),
        (Method::Get, "/") => (
            200,
            "text/html; charset=utf-8",
            include_bytes!("index.html"),
        ),
        (Method::Get, "/kiosk.js") => (200, "text/javascript", include_bytes!("kiosk.js")),
        (Method::Get, "/livekit.js") => (200, "text/javascript", sdk),
        (Method::Get, "/theme.css") => (
            200,
            "text/css",
            asset!("integrations/demo/theme-client.css"),
        ),
        (Method::Get, "/integration-layout.css") => (
            200,
            "text/css",
            asset!("clients/webclient/public/assets/integration-layout.css"),
        ),
        (Method::Get, "/soft-chevron.svg") => {
            (200, "image/svg+xml", include_bytes!("soft-chevron.svg"))
        }
        (Method::Get, "/soft-chevron-red.svg") => {
            (200, "image/svg+xml", include_bytes!("soft-chevron-red.svg"))
        }
        (Method::Get, "/logo.png") => (
            200,
            "image/png",
            asset!("clients/webclient/public/assets/helpbox-logo.png"),
        ),
        (Method::Get, "/assets/dm-sans.ttf") => (
            200,
            "font/ttf",
            asset!("clients/webclient/public/assets/dm-sans.ttf"),
        ),
        (Method::Get, "/waiting.webp") => (
            200,
            "image/webp",
            asset!("integrations/demo/public/assets/ads/eurostar.webp"),
        ),
        (Method::Post, "/calls") if header(&request, "Origin").as_deref() == Some(&origin) => {
            match create_box_call(client, api_url) {
                Ok(call) if !call.token.is_empty() && !call.url.is_empty() => {
                    session = serde_json::to_vec(&call)?;
                    (201, "application/json", &session)
                }
                _ => (503, "text/plain", b"Call unavailable"),
            }
        }
        _ => (404, "text/plain", b"Not found"),
    };
    let response = Response::from_data(body)
        .with_status_code(status)
        .with_header(Header::from_bytes("Content-Type", mime).unwrap())
        .with_header(Header::from_bytes("Cache-Control", "no-store").unwrap())
        .with_header(
            Header::from_bytes(
                "Content-Security-Policy",
                "frame-ancestors 'none'; script-src 'self'; base-uri 'none'",
            )
            .unwrap(),
        );
    request.respond(response)
}

// A dedicated profile keeps Firefox from forwarding the URL to another
// running instance and exiting before the kiosk has loaded.
struct Profile(PathBuf);

impl Profile {
    fn create() -> io::Result<Self> {
        let path = std::env::temp_dir().join(format!("helpbox-{}", std::process::id()));
        let mut dir = fs::DirBuilder::new();
        #[cfg(unix)]
        {
            use std::os::unix::fs::DirBuilderExt;
            dir.mode(0o700);
        }
        dir.create(&path)?;
        Ok(Self(path))
    }
}

impl Drop for Profile {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

pub fn run(client: Client, api_url: String, launch: bool) -> Result<(), Box<dyn Error>> {
    let sdk = fs::read(concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../cloud/node_modules/livekit-client/dist/livekit-client.umd.js"
    ))
    .map_err(|e| {
        io::Error::new(
            e.kind(),
            format!("LiveKit SDK unavailable ({e}). Run npm ci --prefix ../cloud"),
        )
    })?;
    let server = Server::http("127.0.0.1:0").map_err(io::Error::other)?;
    let host = server.server_addr().to_string();
    let url = format!("http://{host}");
    let profile;
    let mut browser = if launch {
        profile = Profile::create()?;
        Some(
            Command::new("firefox")
                .args(["--no-remote", "--profile"])
                .arg(&profile.0)
                .args(["--kiosk", "--private-window", &url])
                .spawn()?,
        )
    } else {
        eprintln!("{url}");
        None
    };
    loop {
        if let Some(child) = &mut browser {
            if let Some(status) = child.try_wait()? {
                if !status.success() {
                    return Err(format!("Firefox exited with {status}").into());
                }
                return Ok(());
            }
        }
        if let Some(request) = server.recv_timeout(Duration::from_millis(250))? {
            // A closed browser tab can drop an outstanding request.
            let _ = serve(request, &host, &sdk, &client, &api_url);
        }
    }
}
