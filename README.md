# Ridhi Sidhi production deployment

This branch is a separate release of the shop website. Do not merge it into the existing Vercel project. The server uses a persistent SQLite volume, with no Firebase or GitHub credentials. Starting the server creates the service catalogue, demo gallery and sample reviews. It creates no customer bookings. Existing Firebase records are left untouched.

## Railway setup

1. Connect the repository as a service using only the `rs-production` branch. Keep the root directory at the repository root and use the Dockerfile. Do not deploy the dist directory as a static site.
2. Use one replica. Attach a persistent volume at `/data` and generate a public domain with the service port as the target. The server reads the Railway volume mount and domain variables and listens on PORT.
3. Set `RS_ADMIN_KEY` privately in the service variables to a random 32–256 character secret. Keep it in a password manager. Never paste it into a commit, log or chat. For a custom domain, set `RS_ORIGIN` to the exact HTTPS origin without a trailing slash.
4. Deploy. The health check at `/healthz` requires the database to open. Check the home page, then use Admin in the footer. Sign in with the owner key. Confirm the displayed shop address, phone, demo media and prices before distributing the new link.
5. Submit a test request with fictional data from a separate browser and verify it in Admin. After restarting the service, confirm that the record is still visible. Delete the test request. Enable volume backups and test restores on a separate volume before accepting customer data.

## Operations

The database is stored at `/data/ridhi-sidhi/shop.sqlite` on Railway. Keep the volume through deployments and plan downtime for deployments with a mounted disk. Use a consistent SQLite backup or stop the service before copying the directory, including its WAL files. Restrict backups and the volume to the owner. This is a single-instance service. A second replica would need a managed shared database.

Only the direct request form creates online bookings. Customers who open WhatsApp still need to send their message there. Staff can record those conversations manually without importing chat history. Private reviews cannot be published. Changing a price does not change stored booking estimates. Verify availability before confirming requests.

The owner session expires after eight hours or when the process restarts. Rotate the key by changing the private variable and redeploying. Sign out after using the dashboard from a shared device.

## Local testing

Use Node.js 24. No npm packages are required. Run `node test.mjs` to check the API and persistence with a temporary test database. Run `node server.mjs` to open a local server on the loopback interface. The local owner key is printed once on startup when no key is configured. Direct file previews use browser storage and cannot update hosted records.

## Other container hosts

Mount persistent storage outside the app and set `RS_DATA_DIR` to its absolute path, `RS_ORIGIN` to your public HTTPS origin, and `RS_ADMIN_KEY` to the private owner secret. Configure a TLS proxy that preserves Host. The Docker image starts as root only to prepare a private data subdirectory and drops privileges before opening the network listener.
