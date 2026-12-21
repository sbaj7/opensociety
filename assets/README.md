# Portable asset handoff

Use Node 24.2+ from the repository root. No dependencies or account are required to pack and test.

    node --test assets/pack.test.mjs
    node assets/pack.mjs pack /tmp/world-objects sculpture.glb sculpture.usda

The packer prints a JSON descriptor for the manifest. Resolve its key under the output directory. Each entry in the manifest's files array contains the source basename, relative key, SHA-256 digest, bytes and media type. Verify both manifest and object digests before importing. The manifest is deterministic across input order. An edit produces a new object and manifest while the earlier version remains available.

Inputs must have distinct basenames, at most 128 files, 64 MiB each. Export core glTF 2.0 binary with embedded buffers and images. Export USDA 1.0 with no asset paths. The packaging checks reject glTF extensions and any USDA at-sign, even in a comment. They are structural checks only. Validate the assets with your importer before use. This handoff does not automatically load or render meshes in any client.

## Optional storage

With approval to write to a specific bucket, configure AWS CLI v2 using its standard local profile. For another S3 provider set AWS_ENDPOINT_URL_S3 to its HTTPS endpoint. Never put credentials in the manifest or repository.

    node assets/pack.mjs upload /tmp/world-objects your-bucket sculpture.glb sculpture.usda

This performs the same local pack, then uploads each object and finally the manifest using conditional create and SHA-256 checksums. The provider must support both features. Any failed write, including an existing key, stops publication. Do not delete earlier objects to force a retry. Upload is optional, incurs provider-specific costs, and was not exercised by the automated test.
