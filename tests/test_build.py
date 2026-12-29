"""Offline smoke tests. Run with python -m unittest discover -s tests."""
import copy
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "paper-atlas"
sys.path.insert(0, str(SKILL / "scripts"))
import build

SAMPLE = SKILL / "assets" / "example.json"


class ReaderTest(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(SAMPLE.read_text(encoding="utf-8"))

    def validate(self, obj=None):
        return build.validate(copy.deepcopy(self.data if obj is None else obj), SAMPLE.parent)

    def test_offline(self):
        html = build.build(SAMPLE)
        self.assertEqual(html,(ROOT / "demo.html").read_text(encoding="utf-8"))
        self.assertIn("data:image/png;base64,",html)
        self.assertNotIn("example.png",html)
        self.assertNotRegex(html, r'<(?:link|img|script)\b[^>]+(?:src|href)="https?://')
        obj=json.loads(re.search(r'id="atlas-data">(.*?)</script>',html,re.S)[1])
        self.assertEqual(len(obj["chapters"]),2)
        self.assertEqual(len(obj["papers"]),2)
        self.assertEqual(len(obj["figures"]),1)
        self.assertGreater(obj["figures"]["load-bars"]["w"],100)

    def test_explanation_and_legacy_notes(self):
        current = self.validate()
        self.data["papers"][0]["limit"] = "Legacy scope note"
        self.assertEqual(self.validate(), current)
        self.data["papers"][0]["why"] = ""
        with self.assertRaisesRegex(ValueError, "paper.why"):
            self.validate()

    def test_optional_explanation_heading(self):
        paper = self.data["papers"][0]
        paper.pop("why_title", None)
        self.assertNotIn("why_title", self.validate()["papers"][0])
        paper["why_title"] = "Where does the trend reverse?"
        self.assertEqual(self.validate()["papers"][0]["why_title"], paper["why_title"])
        for value in ("   ", None, 1, ["heading"]):
            paper["why_title"] = value
            with self.assertRaisesRegex(ValueError, "paper.why_title"):
                self.validate()

    def test_duplicates(self):
        self.data["papers"][0]["id"]="flat"
        with self.assertRaises(ValueError):
            self.validate()
        with self.assertRaises(ValueError):
            json.loads('{"x":1,"x":2}',object_pairs_hook=build.unique)

    def test_dangling_refs(self):
        self.data["chapters"][0]["lessons"][0]["papers"]=["not-a-paper"]
        with self.assertRaises(ValueError):
            self.validate()

    def test_missing_result(self):
        for value in ([],[["only a method"]],[["input",""]]):
            self.data["papers"][0]["changes"]=value
            with self.assertRaises(ValueError):
                self.validate()

    def test_paths_and_urls(self):
        for value in ("../a.png","https://example.org/figure.png","/var/path.png","C:\\private.jpg"):
            obj=copy.deepcopy(self.data)
            obj["figures"]["load-bars"]["file"]=value
            with self.assertRaises(ValueError):
                self.validate(obj)
        for url in ("javascript:alert(1)","file:///x","https://user:p@example.org/a"):
            obj=copy.deepcopy(self.data)
            obj["papers"][0]["url"]=url
            with self.assertRaises(ValueError):
                self.validate(obj)

    def test_no_extra_notes(self):
        self.data["private_notes"]="keep outside"
        with self.assertRaises(ValueError):
            self.validate()

    def test_reject_unreadable(self):
        with self.assertRaises(ValueError):
            build.image_size(b"<html>Please sign in</html>")


if __name__ == "__main__":
    unittest.main()
