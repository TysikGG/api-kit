import { Q2IP } from "../src/index.js";

async function main() {
  const apiKey = process.env.Q2IP_API_KEY;
  if (!apiKey) {
    console.error("Set Q2IP_API_KEY before running this example.");
    process.exit(1);
  }

  const client = new Q2IP({ apiKey });

  const me = await client.getMe();
  console.log("Account:", me);

  const countries = await client.getPublicCountries();
  console.log(`Available countries (${countries.total}):`);
  for (const row of countries.rows.slice(0, 5)) {
    console.log(`- ${row.cc} (${row.name}): ${row.count} IPs from $${row.price}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
