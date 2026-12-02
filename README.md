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

`@zawyehtoo/shared` (validation schemas, permissions, error codes) comes from `retailpos-api`.
Until the first version is published to GitHub Packages, `package.json` links it from the
sibling folder (`file:../retailpos-api/packages/shared`); rebuild it there with
`npm run build:shared` after changing it. CI and the Docker image need the published version:

```bash
npm install @zawyehtoo/shared@<version>
```

## Checks

```bash
npm run typecheck && npm run lint && npm run build
```

`npm run build` and `npm run dev` share the `.next` folder: stop the dev server before building,
and restart it afterwards.
