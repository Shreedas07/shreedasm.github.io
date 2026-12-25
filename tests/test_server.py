import json
import unittest
import urllib.request
from http.server import ThreadingHTTPServer
from threading import Thread

from backend.server import APIError, CareerCraftHandler, _JobLinkParser, _validate_public_https_url, plain_text


class JobPageParserTests(unittest.TestCase):
    def test_extracts_only_link_text_and_preserves_job_links(self):
        parser = _JobLinkParser()
        parser.feed('<a href="/jobs/123"><span>Data Analyst</span> - Apply</a><a href="/about">About us</a>')
        self.assertIn(("/jobs/123", "Data Analyst - Apply"), parser.links)
        self.assertIn(("/about", "About us"), parser.links)

    def test_plain_text_removes_markup_and_collapses_whitespace(self):
        self.assertEqual(plain_text("<p>Build <b>reliable</b> tools</p>"), "Build reliable tools")


class CareerPageValidationTests(unittest.TestCase):
    def test_rejects_non_https_and_nonstandard_ports(self):
        for url in ("http://example.com/careers", "https://example.com:8443/careers"):
            with self.subTest(url=url), self.assertRaises(APIError):
                _validate_public_https_url(url)

    def test_rejects_local_hosts_before_network_access(self):
        for url in ("https://localhost/careers", "https://127.0.0.1/careers"):
            with self.subTest(url=url), self.assertRaises(APIError):
                _validate_public_https_url(url)


class HealthEndpointTests(unittest.TestCase):
    def test_health_endpoint_returns_json_and_allows_configured_origin(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), CareerCraftHandler)
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            request = urllib.request.Request(
                f"http://127.0.0.1:{server.server_port}/api/health",
                headers={"Origin": "https://shreedasm.github.io"},
            )
            with urllib.request.urlopen(request, timeout=2) as response:
                body = json.loads(response.read().decode("utf-8"))
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers.get("Access-Control-Allow-Origin"), "https://shreedasm.github.io")
                self.assertTrue(body["ok"])
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=2)


if __name__ == "__main__":
    unittest.main()
