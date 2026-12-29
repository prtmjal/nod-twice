// One-off: asks Buffer to refresh the Pinterest board list, then reads it. Creates and posts nothing.
import { graphql } from '../lib/buffer.ts';
const note = (s: string) => console.log(`::notice::${s.replace(/\n/g, ' ')}`);
const t = await graphql<{ __schema: { mutationType: { fields: { name: string; args: { name: string; type: { name: string | null; kind: string; ofType: { name: string | null } | null } }[]; type: { name: string | null; kind: string; ofType: { name: string | null } | null } }[] } } }>(
  'query { __schema { mutationType { fields { name args { name type { name kind ofType { name } } } type { name kind ofType { name } } } } } }');
const f = t.ok ? t.data.__schema.mutationType.fields.find(x => x.name === 'refreshPinterestBoards') : null;
note(`refreshPinterestBoards: ${JSON.stringify(f)}`);
const inputType = f?.args[0]?.type.ofType?.name || f?.args[0]?.type.name;
if (inputType) {
  const it = await graphql<{ __type: unknown }>(`query { __type(name: "${inputType}") { inputFields { name type { name kind ofType { name } } } } }`);
  note(`${inputType}: ${JSON.stringify(it)}`);
}
const ret = f?.type.ofType?.name || f?.type.name;
const rt = ret ? await graphql<{ __type: unknown }>(`query { __type(name: "${ret}") { kind fields { name } possibleTypes { name } } }`) : null;
note(`returns ${ret}: ${JSON.stringify(rt)}`);
const id = '6b308742ff36e1dda2f3aa56';
const argName = f?.args[0]?.name;
const tries = [
  `mutation { refreshPinterestBoards(${argName}: { channelId: "${id}" }) { __typename } }`,
  `mutation { refreshPinterestBoards(${argName}: "${id}") { __typename } }`,
];
for (const q of tries) { const r = await graphql<unknown>(q); note(`try: ${JSON.stringify(r).slice(0, 400)}`); if (r.ok) break; }
await new Promise(r => setTimeout(r, 8000));
const one = await graphql<{ channel: unknown }>('query C($input: ChannelInput!) { channel(input: $input) { updatedAt metadata { ... on PinterestMetadata { boards { serviceId name } } } } }', { input: { id } });
note(`after: ${JSON.stringify(one)}`);
