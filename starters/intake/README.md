# Client intake site

Use Node 24 and Bash. Run `bash setup.sh` then `npm start`. Open http://localhost:3000. For development use `npm run dev`. Edit app/brief.json to change copy, theme and sections.

## Deployment and handoff

Run as a non-root Node process behind TLS on a host with persistent storage. Set INTAKE_DIRECTORY to a private absolute directory outside the public web root. The default ./data is for local development. Serverless ephemeral filesystems will not retain submissions. Configure edge rate limits and backups before accepting real requests. No SMTP service is included. The operator reads the private JSON files and follows up by email.

Each successful POST to /api/intake writes a new file after validating name, email, goals and consent. Invalid requests return 4xx and storage errors return 503. No public read endpoint exists. Test with synthetic details, check the new file and confirm a malformed submission writes nothing.

Assign a data owner, agree retention and deletion with the client, add their privacy notice and restrict filesystem access. Monitor 5xx rates and disk space. Run tests monthly and before dependency updates. Roll back to the previous build while preserving the private directory.
