# PRI Platform

An independent skills and career-analysis prototype alongside prompt-evaluation exercises. Students can explore gaps and suggested learning roadmaps; reviewers must check generated claims and recommendations. Scores are heuristic demonstration outputs, not validated hiring decisions or guaranteed outcomes.

## Implemented paths

- React/Vite interface with an Express API and PostgreSQL schema.
- Groq/Llama chat calls for structured JSON drafts and roadmap suggestions.
- JWT authentication and role middleware; PDF text extraction and Cloudinary upload.
- GitHub REST and LeetCode GraphQL profile retrieval with database persistence.
- Full career-analysis route combining stored profile, resume and coding-profile information.

## Setup

Use Node 24 and a local PostgreSQL database. Do not use real candidate data for demonstration.

```sh
cd backend
npm ci
# Create a local .env using the variable names below
# Apply schema.sql to a new local development database
npm start
```

Required backend variables: DATABASE_URL, JWT_SECRET, GROQ_API_KEY, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET. PORT defaults to 3001. Keep values outside Git. A working model account and storage account are required for those live operations; no paid service was provisioned during verification.

In another terminal:

```sh
cd frontend
npm ci
npm run dev
```

Vite serves port 5173 and forwards `/api` to localhost:3001. `npm run build` generates frontend assets; deployment requires a separately configured API proxy.

## Verification

```sh
cd backend
npm test
```

Eight route tests execute the actual Express handlers on localhost, real JWT verification and real embedded PDF text extraction using a fictional profile. PostgreSQL, Groq, GitHub, LeetCode and Cloudinary are mocked: this is reproducible integration-contract evidence, not proof of live service connectivity, model quality or database persistence. See [verification scope](evidence/verification.md).

## Limitations

Scanned PDFs need OCR, which is not implemented. Model output is parsed as JSON but has no comprehensive schema validation. Malformed model JSON currently returns HTTP 500. Some older challenge/session routes use in-memory state and lack the protections of authenticated profile routes. Production hardening, privacy review, retention, rate limits and independently evaluated scoring remain outstanding. The database's existing production TLS configuration also needs review before deployment. Do not deploy this prototype as a candidate selection system.

The source repository historically includes node_modules; installation from package-lock.json is authoritative. Dependency directories are not part of this change.
