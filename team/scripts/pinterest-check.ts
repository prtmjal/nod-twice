// One-off check: what Buffer can see of the Nod Twice Pinterest channel and its boards.
// Prints GitHub annotations only; changes nothing in Buffer.
import { graphql } from '../lib/buffer.ts';
const note = (s: string) => console.log(`::notice::${s.replace(/\n/g, ' ')}`);
const m = await graphql<{ __schema: { mutationType: { fields: { name: string; args: { name: string }[] }[] } } }>('query { __schema { mutationType { fields { name args { name } } } } }');
note(`Mutations: ${m.ok ? m.data.__schema.mutationType.fields.map(f => f.name).join(', ') : m.error}`);
const q = await graphql<{ __schema: { queryType: { fields: { name: string }[] } } }>('query { __schema { queryType { fields { name } } } }');
note(`Queries: ${q.ok ? q.data.__schema.queryType.fields.map(f => f.name).join(', ') : q.error}`);
const one = await graphql<{ channel: unknown }>('query C($input: ChannelInput!) { channel(input: $input) { id updatedAt metadata { __typename ... on PinterestMetadata { boards { serviceId name } } } } }', { input: { id: '6b308742ff36e1dda2f3aa56' } });
note(`channel(): ${JSON.stringify(one)}`);
