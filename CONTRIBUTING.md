# Contributing

Thanks for taking an interest in ChatPilot AI.

## Before you start

- Read the project overview in README.md.
- Keep the original creator attribution intact.
- Do not commit API keys, access tokens, private environment files, personal chat exports, or real user data.
- For substantial changes, open an issue or discuss the proposed approach before implementation.

## Development workflow

1. Create a focused feature branch.
2. Keep each pull request limited to one coherent change.
3. Follow the existing code style and project conventions.
4. Add or update tests for behavior changes, especially authentication and data-ownership logic.
5. Run the relevant checks before opening a pull request.

## Validation

Frontend, from frontend/:

```bash
npm install
npm run lint
npm run build
```

Backend, from the repository root with the backend environment activated:

```bash
python -m pip install -r backend/requirements.txt
python -m pytest
```

If a check cannot be run, state that clearly in the pull request rather than implying it passed.

## Pull request checklist

- [ ] The change has a clear purpose and limited scope.
- [ ] Existing behavior is preserved unless the change explicitly intends otherwise.
- [ ] Tests or validation steps are included in the description.
- [ ] No secrets, private messages, or personal data are included.
- [ ] Documentation is updated where behavior or setup has changed.
- [ ] Screenshots are included only when they help explain a user-facing UI change.

## Commit messages

Use short, descriptive messages with a consistent prefix, for example:

- `feat: add commitment filtering`
- `fix: enforce action ownership checks`
- `docs: clarify local setup`
- `test: cover expired access tokens`
- `refactor: simplify action status mapping`
