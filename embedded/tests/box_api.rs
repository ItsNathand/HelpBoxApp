use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::process::Command;
use std::thread::{self, JoinHandle};

fn mock_api(status: u16, reason: &'static str, body: &'static [u8]) -> (String, JoinHandle<()>) {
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
        write!(
            stream,
            "HTTP/1.1 {status} {reason}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            body.len()
        )
        .unwrap();
        stream.write_all(body).unwrap();
    });

    (format!("http://{address}"), server)
}

#[test]
fn cli_creates_a_call_through_the_local_simulator() {
    let body = br#"{"id":"sim-call","url":"wss://calls.example.test","token":"simulator-only"}"#;
    let (api_url, server) = mock_api(201, "Created", body);
    let output = Command::new(env!("CARGO_BIN_EXE_helpbox-embedded"))
        .env("HELPBOX_BOX_API_URL", api_url)
        .output()
        .unwrap();

    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    assert_eq!(
        serde_json::from_slice::<Value>(&output.stdout).unwrap(),
        json!({
            "id": "sim-call",
            "url": "wss://calls.example.test",
            "token": "simulator-only"
        })
    );
    assert!(output.stderr.is_empty());
    server.join().unwrap();
}

#[test]
fn cli_reports_api_errors_without_printing_a_call() {
    let (api_url, server) = mock_api(503, "Service Unavailable", b"");
    let output = Command::new(env!("CARGO_BIN_EXE_helpbox-embedded"))
        .env("HELPBOX_BOX_API_URL", api_url)
        .output()
        .unwrap();

    assert!(!output.status.success());
    assert!(output.stdout.is_empty());
    assert!(String::from_utf8_lossy(&output.stderr).contains("HTTP 503 Service Unavailable"));
    server.join().unwrap();
}
