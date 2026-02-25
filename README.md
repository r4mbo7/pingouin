# Pingouin

URL monitoring application. Probes your services every minute, displays 48-hour uptime history, and sends daily email recaps.

## Stack

- **Frontend**: React 19 + TypeScript, Material UI, TanStack Query, Vite
- **Backend**: Python/Flask, SQLAlchemy, APScheduler
- **Database**: PostgreSQL 16
- **Email testing**: Mailhog (local)

## Quick Start

```bash
cp .env.example .env
# Edit .env — set AUTH_PASSWORD, JWT_SECRET_KEY, RECAP_EMAIL_TO at minimum

docker compose up -d
docker compose exec backend flask --app app db upgrade

# App: http://localhost:5173
# Mailhog: http://localhost:8025
```

Default credentials: `admin` / `admin` (set `AUTH_USERNAME`/`AUTH_PASSWORD` in `.env`)

## Development

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt

export DATABASE_URL=postgresql://pingouin:pingouin_dev@localhost:5432/pingouin
flask --app app db upgrade
flask --app app run --reload
```

### Frontend

```bash
cd frontend && npm install && npm run dev
```

## Testing

### Backend (pytest)

```bash
# Create test database first:
# docker compose exec db createdb -U pingouin pingouin_test
cd backend && pytest
```

### Frontend unit tests (Vitest)

```bash
cd frontend && npm test
```

### E2E tests (Playwright)

```bash
docker compose up -d
docker compose exec backend flask --app app db upgrade
cd frontend
npx playwright install chromium
npm run test:e2e
```

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `AUTH_USERNAME` | `admin` | Login username |
| `AUTH_PASSWORD` | `admin` | Login password — **change this!** |
| `JWT_SECRET_KEY` | dev default | JWT signing secret — **change this!** |
| `DATABASE_URL` | — | PostgreSQL connection string |
| `MAIL_SERVER` | `mailhog` | SMTP host |
| `MAIL_PORT` | `1025` | SMTP port |
| `MAIL_USE_TLS` | `false` | Enable TLS |
| `RECAP_EMAIL_TO` | `admin@localhost` | Daily recap recipient |
| `RECAP_HOUR` | `8` | Hour (UTC) to send recap |
| `RECAP_MINUTE` | `0` | Minute to send recap |

## Makefile

```
make up               # Start docker compose
make down             # Stop
make migrate          # Run DB migrations
make test-backend     # pytest
make test-frontend    # vitest
make test-e2e         # Playwright
make shell-backend    # bash into backend
make shell-db         # psql into database
```

## Getting started (original)

To make it easy for you to get started with GitLab, here's a list of recommended next steps.

Already a pro? Just edit this README.md and make it your own. Want to make it easy? [Use the template at the bottom](#editing-this-readme)!

## Add your files

* [Create](https://docs.gitlab.com/user/project/repository/web_editor/#create-a-file) or [upload](https://docs.gitlab.com/user/project/repository/web_editor/#upload-a-file) files
* [Add files using the command line](https://docs.gitlab.com/topics/git/add_files/#add-files-to-a-git-repository) or push an existing Git repository with the following command:

```
cd existing_repo
git remote add origin https://gitlab.com/cdlr75/pingouin.git
git branch -M main
git push -uf origin main
```

## Integrate with your tools

* [Set up project integrations](https://gitlab.com/cdlr75/pingouin/-/settings/integrations)

## Collaborate with your team

* [Invite team members and collaborators](https://docs.gitlab.com/user/project/members/)
* [Create a new merge request](https://docs.gitlab.com/user/project/merge_requests/creating_merge_requests/)
* [Automatically close issues from merge requests](https://docs.gitlab.com/user/project/issues/managing_issues/#closing-issues-automatically)
* [Enable merge request approvals](https://docs.gitlab.com/user/project/merge_requests/approvals/)
* [Set auto-merge](https://docs.gitlab.com/user/project/merge_requests/auto_merge/)

## Test and Deploy

Use the built-in continuous integration in GitLab.

* [Get started with GitLab CI/CD](https://docs.gitlab.com/ci/quick_start/)
* [Analyze your code for known vulnerabilities with Static Application Security Testing (SAST)](https://docs.gitlab.com/user/application_security/sast/)
* [Deploy to Kubernetes, Amazon EC2, or Amazon ECS using Auto Deploy](https://docs.gitlab.com/topics/autodevops/requirements/)
* [Use pull-based deployments for improved Kubernetes management](https://docs.gitlab.com/user/clusters/agent/)
* [Set up protected environments](https://docs.gitlab.com/ci/environments/protected_environments/)

***

# Editing this README

When you're ready to make this README your own, just edit this file and use the handy template below (or feel free to structure it however you want - this is just a starting point!). Thanks to [makeareadme.com](https://www.makeareadme.com/) for this template.

## Suggestions for a good README

Every project is different, so consider which of these sections apply to yours. The sections used in the template are suggestions for most open source projects. Also keep in mind that while a README can be too long and detailed, too long is better than too short. If you think your README is too long, consider utilizing another form of documentation rather than cutting out information.

## Name
Choose a self-explaining name for your project.

## Description
Let people know what your project can do specifically. Provide context and add a link to any reference visitors might be unfamiliar with. A list of Features or a Background subsection can also be added here. If there are alternatives to your project, this is a good place to list differentiating factors.

## Badges
On some READMEs, you may see small images that convey metadata, such as whether or not all the tests are passing for the project. You can use Shields to add some to your README. Many services also have instructions for adding a badge.

## Visuals
Depending on what you are making, it can be a good idea to include screenshots or even a video (you'll frequently see GIFs rather than actual videos). Tools like ttygif can help, but check out Asciinema for a more sophisticated method.

## Installation
Within a particular ecosystem, there may be a common way of installing things, such as using Yarn, NuGet, or Homebrew. However, consider the possibility that whoever is reading your README is a novice and would like more guidance. Listing specific steps helps remove ambiguity and gets people to using your project as quickly as possible. If it only runs in a specific context like a particular programming language version or operating system or has dependencies that have to be installed manually, also add a Requirements subsection.

## Usage
Use examples liberally, and show the expected output if you can. It's helpful to have inline the smallest example of usage that you can demonstrate, while providing links to more sophisticated examples if they are too long to reasonably include in the README.

## Support
Tell people where they can go to for help. It can be any combination of an issue tracker, a chat room, an email address, etc.

## Roadmap
If you have ideas for releases in the future, it is a good idea to list them in the README.

## Contributing
State if you are open to contributions and what your requirements are for accepting them.

For people who want to make changes to your project, it's helpful to have some documentation on how to get started. Perhaps there is a script that they should run or some environment variables that they need to set. Make these steps explicit. These instructions could also be useful to your future self.

You can also document commands to lint the code or run tests. These steps help to ensure high code quality and reduce the likelihood that the changes inadvertently break something. Having instructions for running tests is especially helpful if it requires external setup, such as starting a Selenium server for testing in a browser.

## Authors and acknowledgment
Show your appreciation to those who have contributed to the project.

## License
For open source projects, say how it is licensed.

## Project status
If you have run out of energy or time for your project, put a note at the top of the README saying that development has slowed down or stopped completely. Someone may choose to fork your project or volunteer to step in as a maintainer or owner, allowing your project to keep going. You can also make an explicit request for maintainers.
