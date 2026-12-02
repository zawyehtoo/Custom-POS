# retailpos-web

Next.js admin and POS for RetailPOS. The API and specs live in `retailpos-api`
(see `retailpos-api/docs/PRD.md`).

## Local development

Run the API first (see `retailpos-api/README.md`), then:

```bash
npm install
npm run dev     # http://localhost:4100, proxies /api to the API on :4101 (.env.development)
```

## Shared package

`@zawyehtoo/shared` (validation schemas, permissions, error codes) is published from
`Custom-POS-api` to GitHub Packages. `.npmrc` points the `@zawyehtoo` scope there; npm also
needs a GitHub token with `read:packages`, saved once per machine (never in the repo):

```bash
npm config set //npm.pkg.github.com/:_authToken <token>
```

To use a new version, publish it from `Custom-POS-api` (bump the version, push a
`shared-vX.Y.Z` tag), then `npm install @zawyehtoo/shared@X.Y.Z --save-exact` here.

## Checks

```bash
npm run typecheck && npm run lint && npm run build
```

`npm run build` and `npm run dev` share the `.next` folder: stop the dev server before building,
and restart it afterwards.
