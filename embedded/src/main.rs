mod icons;
mod kiosk;
mod media;
mod native_app;

use reqwest::blocking::Client;
use reqwest::header::ACCEPT;
use serde::{Deserialize, Serialize};
use std::env;
use std::error::Error;
use std::io::{self, Write};
use std::time::Duration;

const DEFAULT_API_URL: &str = "https://box.demo.helpbox.live";

#[derive(Deserialize, Serialize)]
pub(crate) struct BoxCall {
    pub(crate) id: String,
    pub(crate) url: String,
    pub(crate) token: String,
}

pub(crate) fn create_box_call(client: &Client, api_url: &str) -> Result<BoxCall, Box<dyn Error>> {
    let endpoint = format!("{}/calls", api_url.trim_end_matches('/'));
    let response = client
        .post(endpoint)
        .header(ACCEPT, "application/json")
        .send()?;

    if !response.status().is_success() {
        return Err(
            io::Error::other(format!("box API returned HTTP {}", response.status())).into(),
        );
    }

    Ok(response.json()?)
}

const USAGE: &str = "\
Usage: helpbox-embedded [--kiosk | --windowed | --serve | --help | --version]

Modes:
  (none)       Create one Box API call session and print JSON to stdout
  --kiosk      Launch the native GTK 4 kiosk app fullscreen
  --windowed   Launch the native GTK 4 kiosk app in a window
  --serve      Run the legacy browser kiosk server on loopback

Environment:
  HELPBOX_BOX_API_URL   Override Box API base URL (default: https://box.demo.helpbox.live)
";

fn run() -> Result<(), Box<dyn Error>> {
    let args = env::args().skip(1).collect::<Vec<_>>();
    match args.as_slice() {
        [flag] if flag == "--help" || flag == "-h" => {
            print!("{USAGE}");
            return Ok(());
        }
        [flag] if flag == "--version" || flag == "-V" => {
            println!("helpbox-embedded {}", env!("CARGO_PKG_VERSION"));
            return Ok(());
        }
        [] | [_] => {}
        _ => return Err("Usage: helpbox-embedded [--kiosk | --windowed | --serve]".into()),
    }

    let api_url = match env::var("HELPBOX_BOX_API_URL") {
        Ok(url) => {
            let trimmed = url.trim().to_owned();
            if trimmed.is_empty() {
                return Err("HELPBOX_BOX_API_URL must not be empty".into());
            }
            trimmed
        }
        Err(env::VarError::NotPresent) => DEFAULT_API_URL.to_owned(),
        Err(error) => return Err(error.into()),
    };
    let client = Client::builder()
        .connect_timeout(Duration::from_secs(5))
        .timeout(Duration::from_secs(15))
        .build()?;
    match args.as_slice() {
        [] => (),
        [mode] if mode == "--kiosk" => {
            return native_app::run(client, api_url, true);
        }
        [mode] if mode == "--windowed" => {
            return native_app::run(client, api_url, false);
        }
        [mode] if mode == "--serve" => {
            return kiosk::run(client, api_url, false);
        }
        _ => return Err("Usage: helpbox-embedded [--kiosk | --windowed | --serve]".into()),
    }
    let call = create_box_call(&client, &api_url)?;

    let mut stdout = io::stdout().lock();
    serde_json::to_writer(&mut stdout, &call)?;
    stdout.write_all(b"\n")?;
    Ok(())
}

fn main() {
    if let Err(error) = run() {
        eprintln!("helpbox-embedded: {error}");
        std::process::exit(1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{BufRead, BufReader};
    use std::net::TcpListener;
    use std::thread;

    #[test]
    fn posts_to_calls_without_a_body_and_parses_the_response() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let address = listener.local_addr().unwrap();
        let server = thread::spawn(move || {
            let (stream, _) = listener.accept().unwrap();
            let mut reader = BufReader::new(stream);
            let mut request_line = String::new();
            reader.read_line(&mut request_line).unwrap();
            assert!(request_line.starts_with("POST /calls HTTP/"));

            let mut headers = Vec::new();
            loop {
                let mut line = String::new();
                reader.read_line(&mut line).unwrap();
                if line == "\r\n" {
                    break;
                }
                headers.push(line);
            }
            assert!(headers
                .iter()
                .any(|line| line.eq_ignore_ascii_case("accept: application/json\r\n")));
            assert!(!headers
                .iter()
                .any(|line| line.to_ascii_lowercase().starts_with("transfer-encoding:")));
            assert!(headers
                .iter()
                .filter_map(|line| line.strip_prefix("content-length:"))
                .all(|value| value.trim() == "0"));

            let mut stream = reader.into_inner();
            let body = br#"{"id":"call-id","url":"wss://calls.example","token":"short-lived"}"#;
            write!(
                stream,
                "HTTP/1.1 201 Created\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                body.len()
            )
            .unwrap();
            stream.write_all(body).unwrap();
        });

        let client = Client::builder().build().unwrap();
        let call = create_box_call(&client, &format!("http://{address}/")).unwrap();
        assert_eq!(call.id, "call-id");
        assert_eq!(call.url, "wss://calls.example");
        assert_eq!(call.token, "short-lived");
        server.join().unwrap();
    }

    #[test]
    fn reports_non_success_api_responses() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let address = listener.local_addr().unwrap();
        let server = thread::spawn(move || {
            let (stream, _) = listener.accept().unwrap();
            let mut reader = BufReader::new(stream);
            let mut line = String::new();
            reader.read_line(&mut line).unwrap();
            loop {
                line.clear();
                reader.read_line(&mut line).unwrap();
                if line == "\r\n" {
                    break;
                }
            }

            let mut stream = reader.into_inner();
            write!(
                stream,
                "HTTP/1.1 503 Service Unavailable\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
            )
            .unwrap();
        });

        let client = Client::builder().build().unwrap();
        let error = create_box_call(&client, &format!("http://{address}"))
            .err()
            .unwrap();
        assert!(error.to_string().contains("HTTP 503 Service Unavailable"));
        server.join().unwrap();
    }
}
