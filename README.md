# Ridhi Sidhi production deployment

This branch is a separate release of the shop website. Do not merge it into the existing Vercel project. The server uses a persistent SQLite volume, with no Firebase or GitHub credentials. Starting the server creates the service catalogue, demo gallery and sample reviews. It creates no customer bookings. Existing Firebase records are left untouched.

## Railway setup

1. Connect the repository as a service using only the `rs-production` branch. Keep the root directory at the repository root and use the Dockerfile. Do not deploy the dist directory as a static site.
2. Use one replica. Attach a persistent volume at `/data` and generate a public domain with the service port as the target. The server reads the Railway volume mount and domain variables and listens on PORT.
3. Set `RS_ADMIN_KEY` privately in the service variables to a random 32–256 character secret. Keep it in a password manager. Never paste it into a commit, log or chat. For a custom domain, set `RS_ORIGIN` to the exact HTTPS origin without a trailing slash.
4. Deploy. The health check at `/healthz` requires the database to open. Check the home page, then use Admin in the footer. Sign in with the owner key. Confirm the displayed shop address, phone, demo media and prices before distributing the new link.
5. Verify a fictional booking in a test environment and check persistence across a restart. Open Admin → Backups and save a copy to secure storage before accepting customer data.

## Recovery copies

The app saves a verified SQLite copy on startup. While running, it checks every five minutes and replaces today's copy if the data changed. A new day starts at midnight in India. Up to seven daily copies share a 96 MiB budget in the private folder next to the database. A recent deletion may remain in older copies until they expire. This uses the same volume as the shop, so a lost volume would also lose the recovery copies.

On a trusted device, sign in through Admin, choose Backups and select Download current copy. That button checks for pending changes first. Use the dated buttons for an older copy. Keep the unencrypted files on encrypted storage away from the server. They contain customer details, reviews, shop settings and uploaded photos. The password and sessions are excluded. Never upload a database to GitHub or a public site. Code and built-in demo assets are in the release branch.

If Backups reports a failure, check the logs, folder permissions and free space immediately. To keep space available for bookings the app stops making copies if the database exceeds 48 MiB or copying would leave less than 64 MiB free. Existing copies remain downloadable. Arrange more capacity or a separate backup service before the shop reaches these limits.

### Test a restore

1. Use a trusted download. On a separate machine or a new private test volume, verify the file from the release root with Node 24 using `node --input-type=module -e "import {checkCopy} from './snapshots.mjs'; console.log(checkCopy(process.argv[1]))" /path/to/download.sqlite`. A successful check prints the saved revision.
2. Choose an empty private directory outside the release. Create its `ridhi-sidhi` subdirectory and copy the verified file there as `shop.sqlite`. Use a fresh directory so that old WAL files cannot change the restored data. Point `RS_DATA_DIR` at the parent directory for a local run and start `node server.mjs`. Check bookings, reviews and prices through Admin.
3. For production recovery, pause new requests and preserve the existing volume. Use the tested database on a fresh private volume mounted at `/data`, then start a single instance. Check the health endpoint and sign in to confirm records. Keep the old volume until the recovery is verified. A restore returns data to the time of the copy.

## Operations

The database is stored at `/data/ridhi-sidhi/shop.sqlite` on Railway. Keep the volume through deployments and plan downtime for deployments with a mounted disk. Use a consistent SQLite backup or stop the service before copying the directory, including its WAL files. Restrict backups and the volume to the owner. This is a single-instance service. A second replica would need a managed shared database.

Only the direct request form creates online bookings. Customers who open WhatsApp still need to send their message there. Staff can record those conversations manually without importing chat history. Private reviews cannot be published. Changing a price does not change stored booking estimates. Verify availability before confirming requests.

The owner session expires after eight hours or when the process restarts. Rotate the key by changing the private variable and redeploying. Sign out after using the dashboard from a shared device.

## Local testing

Use Node.js 24. No npm packages are required. Run `node test.mjs` to check the API and persistence with a temporary test database. Run `node server.mjs` to open a local server on the loopback interface. The local owner key is printed once on startup when no key is configured. Direct file previews use browser storage and cannot update hosted records.

## Other container hosts

Mount persistent storage outside the app and set `RS_DATA_DIR` to its absolute path, `RS_ORIGIN` to your public HTTPS origin, and `RS_ADMIN_KEY` to the private owner secret. Configure a TLS proxy that preserves Host. The Docker image starts as root only to prepare a private data subdirectory and drops privileges before opening the network listener.
