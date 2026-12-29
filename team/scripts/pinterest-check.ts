// One-off check: what Buffer can see of the Nod Twice Pinterest channel and its boards.
// Prints GitHub annotations only; changes nothing in Buffer.
import { graphql } from '../lib/buffer.ts';
const note = (s: string) => console.log(`::notice::${s.replace(/\n/g, ' ')}`);

const fields = await graphql<{ __type: { fields: { name: string }[] } }>('query { __type(name: "Channel") { fields { name } } }');
note(`Channel fields: ${fields.ok ? fields.data.__type?.fields.map(f => f.name).join(', ') : fields.error}`);
const acct = await graphql<{ account: { organizations: { id: string; name?: string }[] } }>('query { account { organizations { id name } } }');
if (!acct.ok) { note(`account: ${acct.error}`); process.exit(0); }
const orgs = acct.data.account?.organizations ?? [];
note(`organizations: ${orgs.map(o => `${o.name} (${o.id})`).join(' | ')}`);
const extra = fields.ok ? ['isDisconnected', 'isLocked', 'type', 'serviceId', 'scopes', 'updatedAt', 'externalLink'].filter(f => fields.data.__type?.fields.some(x => x.name === f)) : [];
for (const o of orgs) {
  const ch = await graphql<{ channels: Record<string, unknown>[] }>(
    `query C($input: ChannelsInput!) { channels(input: $input) { id name service ${extra.join(' ')} metadata { __typename ... on PinterestMetadata { boards { serviceId name } } } } }`,
    { input: { organizationId: o.id } });
  if (!ch.ok) { note(`${o.name} channels: ${ch.error}`); continue; }
  for (const c of ch.data.channels ?? []) note(`${o.name}: ${JSON.stringify(c)}`);
}
