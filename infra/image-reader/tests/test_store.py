import unittest

from reader import samples
from reader.store import IconStore
from tests.fixtures import MemoryIcons, png


class IconStoreTest(unittest.TestCase):
    def test_reads_an_icon_once_and_keeps_it(self):
        icons = MemoryIcons({"https://img.example/a.png": png(samples.icon(1))})
        store = IconStore(fetch=icons)
        first = store.get_many(["https://img.example/a.png"])
        second = store.get_many(["https://img.example/a.png"])
        self.assertIsNotNone(first["https://img.example/a.png"])
        self.assertIs(first["https://img.example/a.png"], second["https://img.example/a.png"])
        self.assertEqual(icons.reads, ["https://img.example/a.png"])

    def test_tries_a_failed_icon_again_on_the_next_reading(self):
        icons = MemoryIcons({})
        store = IconStore(fetch=icons)
        self.assertIsNone(store.get_many(["https://img.example/b.png"])["https://img.example/b.png"])
        store.get_many(["https://img.example/b.png"])
        self.assertEqual(len(icons.reads), 2)

    def test_reads_only_under_the_allowed_addresses(self):
        icons = MemoryIcons({"https://other.example/a.png": png(samples.icon(1))})
        store = IconStore(prefixes=["https://img.example/media"], fetch=icons)
        self.assertIsNone(store.get_many(["https://other.example/a.png"])["https://other.example/a.png"])
        self.assertFalse(store.allowed("https://img.example/media-other/a.png"))
        self.assertTrue(store.allowed("https://img.example/media/a.png"))
        self.assertEqual(icons.reads, [])

    def test_refuses_plain_http_and_inline_data_without_a_prefix_list(self):
        store = IconStore(fetch=MemoryIcons({}))
        self.assertFalse(store.allowed("http://img.example/a.png"))
        self.assertFalse(store.allowed("data:image/png;base64,AAAA"))
        self.assertFalse(store.allowed("https://user:secret@img.example/a.png"))
        self.assertTrue(store.allowed("https://img.example/a.png"))

    def test_forgets_the_icons_used_longest_ago_beyond_its_limit(self):
        icons = MemoryIcons({f"https://img.example/{n}.png": png(samples.icon(n)) for n in range(3)})
        store = IconStore(limit=2, fetch=icons)
        store.get_many([f"https://img.example/{n}.png" for n in range(3)])
        store.get_many(["https://img.example/0.png"])
        self.assertEqual(icons.reads.count("https://img.example/0.png"), 2)


if __name__ == "__main__":
    unittest.main()
