# Northstar Studio client demo

Northstar Studio is fictional. Use synthetic contact information. The package combines the editable Digital Library project, an independent Next.js site and examples of the documents you can send to a client.

## Run the site

1. Extract `client-intake.zip` into an empty folder outside the Digital Library checkout.
2. In that folder, use Node 24 and Bash to run `bash setup.sh`. The script installs the locked dependencies, tests the form and builds the production site.
3. Run `npm start -- --port 3100` and open <http://localhost:3100>. Follow **What happens next**, then return to the request form.
4. Try the name Demo Client, the address demo@example.org and the goal “Make the contact form easier to use.” Submit the form and check for one new JSON file in `data/`.

The operator follows up manually. Before real use, review the site's README, arrange private persistent storage, complete a manual accessibility review and confirm the privacy notice and retention policy.

## Explore the engineering workspace

1. From the Digital Library repository, run `npm ci` and `npm run dev`. Open <http://localhost:3000/engineering/history>.
2. Choose **Open Northstar demo** or import `northstar-project.json` with **Open backup as a copy**. Both create a separate local copy.
3. In **Requirements**, review the four verified checks, manual accessibility review and blocked production launch.
4. In **Project Studio**, edit the form and reorder supporting pages. Preview submissions stay in the browser. Sign in to export a customized site.
5. In **Client delivery**, choose **Case study** and select all four verified items to reproduce `case-study.md`. Select all six items under **Handoff** to reproduce `handoff.md`. The proposal includes only the drafted scope. Review each document before sharing.

## Rebuild the package

From a Digital Library checkout, run `npm ci` followed by `npm run build:demo`. The output is `dist/northstar-demo.zip`. Building the sample uses only the checked-in fixture, starter and screenshots. It does not read browser data or private projects.

For a full check on Linux with Bash and unzip, run `npm test`, `npm run build`, `npx playwright install chromium`, `npm run smoke` and `npm run verify:demo`. These last two commands exercise the workspace and the standalone application respectively.
