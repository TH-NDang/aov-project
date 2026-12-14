import datetime
import os
import unittest
from unittest import mock

import r2

# The example keys and requests of the Amazon S3 Signature Version 4 documentation, with the signatures it prints.
KEY_ID = "AKIAIOSFODNN7EXAMPLE"
SECRET = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
MOMENT = datetime.datetime(2013, 5, 24, tzinfo=datetime.timezone.utc)
HOST = "examplebucket.s3.amazonaws.com"


def signature(header: str) -> str:
    return header.rsplit("Signature=", 1)[1]


class SignatureTest(unittest.TestCase):
    def test_the_signing_key_is_derived_as_the_documentation_shows(self):
        key = r2.signing_key("wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY", "20120215", "us-east-1", "iam")

        self.assertEqual(key.hex(), "f4780e2d9f65fa895f9c67b32ce1baf0b0d8a43505a000a1a9e090d414db404d")

    def test_a_get_with_a_range_is_signed_as_the_documentation_shows(self):
        headers = {"Host": HOST, "Range": "bytes=0-9", "x-amz-content-sha256": r2.EMPTY_HASH,
                   "x-amz-date": "20130524T000000Z"}

        header = r2.authorization("GET", f"https://{HOST}/test.txt", headers, r2.EMPTY_HASH, KEY_ID, SECRET,
                                  "us-east-1", MOMENT)

        self.assertEqual(signature(header), "f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41")
        self.assertIn("SignedHeaders=host;range;x-amz-content-sha256;x-amz-date", header)

    def test_a_put_of_a_key_with_a_reserved_character_is_signed_as_the_documentation_shows(self):
        body = "44ce7dd67c959e0d3524ffac1771dfbba87d2b6b4b4e99e42034a8b803f8b072"
        headers = {"Host": HOST, "Date": "Fri, 24 May 2013 00:00:00 GMT", "x-amz-content-sha256": body,
                   "x-amz-date": "20130524T000000Z", "x-amz-storage-class": "REDUCED_REDUNDANCY"}

        header = r2.authorization("PUT", f"https://{HOST}/test%24file.text", headers, body, KEY_ID, SECRET,
                                  "us-east-1", MOMENT)

        self.assertEqual(signature(header), "98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd")

    def test_query_parameters_are_signed_in_order(self):
        headers = {"Host": HOST, "x-amz-content-sha256": r2.EMPTY_HASH, "x-amz-date": "20130524T000000Z"}

        header = r2.authorization("GET", f"https://{HOST}/?prefix=J&max-keys=2", headers, r2.EMPTY_HASH, KEY_ID,
                                  SECRET, "us-east-1", MOMENT)

        self.assertEqual(signature(header), "34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7")


class BucketTest(unittest.TestCase):
    def test_the_endpoint_comes_from_the_account_and_the_bucket_has_a_default(self):
        env = {"RECORDER_R2_ACCOUNT_ID": "acc", "RECORDER_R2_ACCESS_KEY_ID": "id",
               "RECORDER_R2_SECRET_ACCESS_KEY": "secret"}

        with mock.patch.dict(os.environ, env, clear=True):
            bucket = r2.Bucket.from_env()

        self.assertEqual(bucket.url("inbox/a b.tar.gz"),
                         "https://acc.r2.cloudflarestorage.com/aov-recorder-exchange/inbox/a%20b.tar.gz")

    def test_missing_settings_are_named_without_any_value(self):
        with mock.patch.dict(os.environ, {"RECORDER_R2_SECRET_ACCESS_KEY": "do-not-show"}, clear=True):
            with self.assertRaises(r2.Missing) as caught:
                r2.Bucket.from_env()

        message = str(caught.exception)
        self.assertIn("RECORDER_R2_ACCOUNT_ID", message)
        self.assertIn("RECORDER_R2_ACCESS_KEY_ID", message)
        self.assertNotIn("do-not-show", message)


if __name__ == "__main__":
    unittest.main()
