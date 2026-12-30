# Module Checklist

Use this checklist when implementing a new Edunic API module.

## Before Coding

1. Create a new branch for the module request.
2. Review `AGENTS.md` for the school boundary and current roadmap.
3. Inspect an existing module in `apps/edunic-api/src/modules/`.
4. Identify the role and relationship checks for the entity.

## Implementation

1. Add Zod schemas for params, query, and body as needed.
2. Add a repository with scoped queries and delete guards.
3. Add a service that owns business logic and response shaping.
4. Add Fastify routes that only parse/validate input and delegate.
5. Register the route in `apps/edunic-api/src/routes/index.ts`.
6. Document the endpoints in `apps/edunic-api/src/docs/openapi.ts`.

## Verification

1. Run `nx build api`.
2. Run `nx lint api`.
3. Check `http://localhost:3000/docs`.
4. Mention any pre-existing warnings separately from new issues.

## Data Safety

- Check ownership on list and detail operations.
- Never place business logic directly in route handlers.
- Never delete records that still have dependent academic data without an explicit rule.
