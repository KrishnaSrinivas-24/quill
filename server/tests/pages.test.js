const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();

async function signUp(email = 'alice@example.com') {
  const res = await request(app).post('/api/auth/register').send({ name: 'User', email, password: 'correct-horse' });
  return res.body.token;
}

// Small client bound to one user's token.
function as(token) {
  const auth = (r) => r.set('Authorization', `Bearer ${token}`);
  return {
    get: (url) => auth(request(app).get(url)),
    post: (url, body = {}) => auth(request(app).post(url)).send(body),
    patch: (url, body = {}) => auth(request(app).patch(url)).send(body),
    del: (url) => auth(request(app).delete(url)),
  };
}

async function createPage(client, body = {}) {
  const res = await client.post('/api/pages', body);
  expect(res.status).toBe(201);
  return res.body.page;
}

let alice;
beforeEach(async () => {
  alice = as(await signUp());
});

describe('auth guard', () => {
  it('rejects page requests without a token', async () => {
    const res = await request(app).get('/api/pages');
    expect(res.status).toBe(401);
  });
});

describe('creating and reading pages', () => {
  it('creates a page with defaults', async () => {
    const page = await createPage(alice);
    expect(page).toMatchObject({ title: 'Untitled', icon: '📄', parentId: null, blocks: [] });
    expect(page.id).toEqual(expect.any(String));
  });

  it('returns the nested tree for root > child > grandchild', async () => {
    const root = await createPage(alice, { title: 'Root' });
    const child = await createPage(alice, { title: 'Child', parentId: root.id });
    await createPage(alice, { title: 'Grandchild', parentId: child.id });

    const res = await alice.get('/api/pages');
    expect(res.status).toBe(200);
    expect(res.body.tree).toHaveLength(1);
    expect(res.body.tree[0].title).toBe('Root');
    expect(res.body.tree[0].children[0].title).toBe('Child');
    expect(res.body.tree[0].children[0].children[0].title).toBe('Grandchild');
    // The tree is for the sidebar: it must not ship every page's blocks.
    expect(res.body.tree[0].blocks).toBeUndefined();
  });

  it('rejects a parentId that does not belong to the user with 404', async () => {
    const bob = as(await signUp('bob@example.com'));
    const bobsPage = await createPage(bob);
    const res = await alice.post('/api/pages', { parentId: bobsPage.id });
    expect(res.status).toBe(404);
  });
});

describe('ownership and ids', () => {
  it("hides another user's page behind 404, not 403", async () => {
    const bob = as(await signUp('bob@example.com'));
    const bobsPage = await createPage(bob);
    for (const res of [
      await alice.get(`/api/pages/${bobsPage.id}`),
      await alice.patch(`/api/pages/${bobsPage.id}`, { title: 'hijack' }),
      await alice.del(`/api/pages/${bobsPage.id}`),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
  });

  it('answers a malformed id with 400 INVALID_ID instead of a 500', async () => {
    const res = await alice.get('/api/pages/abc');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
  });
});

describe('editing content', () => {
  it('saves title, icon and blocks', async () => {
    const page = await createPage(alice);
    const blocks = [
      { type: 'heading1', text: 'Plan' },
      { type: 'todo', text: 'Ship it', checked: true },
      { type: 'divider' },
    ];
    const res = await alice.patch(`/api/pages/${page.id}`, { title: 'Sprint', icon: '🚀', blocks });
    expect(res.status).toBe(200);
    expect(res.body.page).toMatchObject({ title: 'Sprint', icon: '🚀' });
    expect(res.body.page.blocks.map((b) => [b.type, b.text, b.checked])).toEqual([
      ['heading1', 'Plan', false],
      ['todo', 'Ship it', true],
      ['divider', '', false],
    ]);
    expect(res.body.page.blocks[0].id).toEqual(expect.any(String));

    const reread = await alice.get(`/api/pages/${page.id}`);
    expect(reread.body.page.blocks).toHaveLength(3);
  });

  it('rejects an unknown block type with 422', async () => {
    const page = await createPage(alice);
    const res = await alice.patch(`/api/pages/${page.id}`, { blocks: [{ type: 'video', text: 'x' }] });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects more than 500 blocks with 422', async () => {
    const page = await createPage(alice);
    const blocks = Array.from({ length: 501 }, () => ({ type: 'paragraph', text: 'x' }));
    const res = await alice.patch(`/api/pages/${page.id}`, { blocks });
    expect(res.status).toBe(422);
  });

  it('accepts the largest page the limits allow (500 blocks of 5000 characters)', async () => {
    const page = await createPage(alice);
    const blocks = Array.from({ length: 500 }, () => ({ type: 'paragraph', text: 'x'.repeat(5000) }));
    const res = await alice.patch(`/api/pages/${page.id}`, { blocks });
    expect(res.status).toBe(200);
    expect(res.body.page.blocks).toHaveLength(500);
  });

  it('ignores fields the client must not set, such as owner', async () => {
    const bob = as(await signUp('bob@example.com'));
    const page = await createPage(alice);
    await alice.patch(`/api/pages/${page.id}`, { title: 'Mine', owner: '000000000000000000000000' });
    expect((await alice.get(`/api/pages/${page.id}`)).status).toBe(200);
    expect((await bob.get(`/api/pages/${page.id}`)).status).toBe(404);
  });
});

describe('moving pages', () => {
  let root;
  let child;
  let grandchild;
  beforeEach(async () => {
    root = await createPage(alice, { title: 'Root' });
    child = await createPage(alice, { title: 'Child', parentId: root.id });
    grandchild = await createPage(alice, { title: 'Grandchild', parentId: child.id });
  });

  it('refuses to move a page under its own descendant with 409 INVALID_MOVE', async () => {
    const res = await alice.patch(`/api/pages/${root.id}/move`, { parentId: grandchild.id });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_MOVE');
  });

  it('moves a page to the top level', async () => {
    const res = await alice.patch(`/api/pages/${grandchild.id}/move`, { parentId: null });
    expect(res.status).toBe(200);
    const { body } = await alice.get('/api/pages');
    expect(body.tree.map((n) => n.title).sort()).toEqual(['Grandchild', 'Root']);
  });
});

describe('trash', () => {
  let root;
  let child;
  let grandchild;
  beforeEach(async () => {
    root = await createPage(alice, { title: 'Root' });
    child = await createPage(alice, { title: 'Child', parentId: root.id });
    grandchild = await createPage(alice, { title: 'Grandchild', parentId: child.id });
  });

  it('trashing a page hides it and its descendants and lists only the top trashed page', async () => {
    expect((await alice.del(`/api/pages/${child.id}`)).status).toBe(204);

    const tree = (await alice.get('/api/pages')).body.tree;
    expect(tree[0].children).toEqual([]);

    const trash = (await alice.get('/api/pages/trash')).body.pages;
    expect(trash.map((p) => p.title)).toEqual(['Child']);

    expect((await alice.get(`/api/pages/${grandchild.id}`)).status).toBe(404);
  });

  it('restoring brings the descendants back too', async () => {
    await alice.del(`/api/pages/${child.id}`);
    const res = await alice.post(`/api/pages/${child.id}/restore`);
    expect(res.status).toBe(200);
    const tree = (await alice.get('/api/pages')).body.tree;
    expect(tree[0].children[0].children[0].title).toBe('Grandchild');
  });

  it('restoring a page whose parent is still trashed moves it to the top level', async () => {
    await alice.del(`/api/pages/${child.id}`);
    await alice.del(`/api/pages/${root.id}`);
    const res = await alice.post(`/api/pages/${child.id}/restore`);
    expect(res.status).toBe(200);
    expect(res.body.page.parentId).toBeNull();
    const tree = (await alice.get('/api/pages')).body.tree;
    expect(tree.map((n) => n.title)).toEqual(['Child']);
  });

  it('trashing a parent after a child was trashed separately keeps the child as its own trash entry', async () => {
    await alice.del(`/api/pages/${grandchild.id}`);
    await alice.del(`/api/pages/${root.id}`);
    const titles = (await alice.get('/api/pages/trash')).body.pages.map((p) => p.title).sort();
    expect(titles).toEqual(['Grandchild', 'Root']);
  });

  it('refuses to permanently delete a page that is not in the trash with 409 NOT_IN_TRASH', async () => {
    const res = await alice.del(`/api/pages/${root.id}/permanent`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_IN_TRASH');
  });

  it('permanently deletes a trashed page and its descendants', async () => {
    await alice.del(`/api/pages/${root.id}`);
    expect((await alice.del(`/api/pages/${root.id}/permanent`)).status).toBe(204);
    expect((await alice.get('/api/pages/trash')).body.pages).toEqual([]);
    expect((await alice.post(`/api/pages/${child.id}/restore`)).status).toBe(404);
  });
});

describe('search', () => {
  it('finds pages by block text with a snippet and ignores trashed pages', async () => {
    const live = await createPage(alice, { title: 'Release notes' });
    await alice.patch(`/api/pages/${live.id}`, { blocks: [{ type: 'paragraph', text: 'Fixed the Kubernetes rollout' }] });
    const gone = await createPage(alice, { title: 'Old kubernetes notes' });
    await alice.del(`/api/pages/${gone.id}`);

    const res = await alice.get('/api/pages/search?q=kubernetes');
    expect(res.status).toBe(200);
    expect(res.body.results).toEqual([
      { id: live.id, title: 'Release notes', icon: '📄', snippet: 'Fixed the Kubernetes rollout' },
    ]);
  });

  it('treats regex characters in the query literally', async () => {
    await createPage(alice, { title: 'a+b' });
    const res = await alice.get(`/api/pages/search?q=${encodeURIComponent('a+b')}`);
    expect(res.body.results.map((r) => r.title)).toEqual(['a+b']);
    expect((await alice.get(`/api/pages/search?q=${encodeURIComponent('(')}`)).status).toBe(200);
  });

  it('requires a query', async () => {
    expect((await alice.get('/api/pages/search')).status).toBe(422);
  });

  it("never returns another user's pages", async () => {
    const bob = as(await signUp('bob@example.com'));
    await createPage(bob, { title: 'Secret plan' });
    const res = await alice.get('/api/pages/search?q=secret');
    expect(res.body.results).toEqual([]);
  });
});
