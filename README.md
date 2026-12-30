# BaboJUGitInit

Templates for my new projects, in Python or Node/TypeScript.

## Create a project

Requires [uv](https://docs.astral.sh/uv/), and npm for `node-ts`.

```bash
./scripts/new-project.sh python ~/Projects/my-app
./scripts/new-project.sh node-ts ~/Projects/my-web --description "My web app"
```

After pushing the project to GitHub, add its labels, security settings, and protection of `main`:

```bash
./scripts/setup-github.sh <owner>/my-app
```

## Update a project

Commit the template change here, then tag and push it. In the project, on a new branch with a clean working tree:

```bash
uvx copier update --defaults
```

## Test a template

Generate a project from the current files and run its checks:

```bash
./scripts/test-template.sh python
```

## License

[MIT](LICENSE)
