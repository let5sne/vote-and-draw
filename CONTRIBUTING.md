# Contributing to Company Celebration

Thank you for your interest in contributing! This document provides guidelines for contributing to this project.

## Getting Started

### Prerequisites

- Node.js 18+ and pnpm
- MySQL 8.0+
- Redis 6.0+

### Development Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/company-celebration.git
   cd company-celebration
   ```

2. **Install dependencies**
   ```bash
   pnpm install
   ```

3. **Set up environment variables**
   ```bash
   # Copy example files
   cp .env.production.example .env.production
   cp packages/server/.env.example packages/server/.env
   cp packages/client-mobile/.env.example packages/client-mobile/.env.development
   cp packages/client-screen/.env.example packages/client-screen/.env.development

   # Edit the files with your actual values
   ```

4. **Start development servers**
   ```bash
   # Start database (Docker)
   docker-compose -f docker-compose.dev.yml up -d

   # Run database migrations
   cd packages/server
   pnpm prisma migrate dev

   # Start all services
   pnpm dev
   ```

## Development Workflow

### Branch Naming

- `feat/feature-name` - New features
- `fix/bug-description` - Bug fixes
- `refactor/description` - Code refactoring
- `docs/description` - Documentation updates
- `chore/description` - Maintenance tasks

### Commit Messages

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Adding or updating tests
- `chore`: Maintenance tasks

**Examples:**
```
feat(voting): add real-time vote counting
fix(auth): resolve WeChat OAuth redirect issue
docs(readme): update deployment instructions
```

### Code Style

- **TypeScript**: Use strict mode, add type annotations
- **Vue**: Use Composition API with `<script setup>`
- **Formatting**: Run `pnpm format` before committing
- **Linting**: Run `pnpm lint` to check for issues

### Testing

- Write tests for new features
- Ensure existing tests pass: `pnpm test`
- Add integration tests for critical flows

## Pull Request Process

1. **Create a feature branch** from `main`
2. **Make your changes** following the guidelines above
3. **Test thoroughly** - ensure nothing breaks
4. **Update documentation** if needed
5. **Submit a PR** with:
   - Clear title and description
   - Reference to related issues
   - Screenshots/videos for UI changes
6. **Address review feedback** promptly
7. **Squash commits** if requested

### PR Checklist

- [ ] Code follows project style guidelines
- [ ] Tests added/updated and passing
- [ ] Documentation updated
- [ ] No sensitive data in commits
- [ ] Commit messages follow conventions
- [ ] Branch is up to date with main

## Reporting Issues

### Bug Reports

Include:
- Clear description of the issue
- Steps to reproduce
- Expected vs actual behavior
- Environment details (OS, Node version, etc.)
- Screenshots/logs if applicable

### Feature Requests

Include:
- Clear description of the feature
- Use case and benefits
- Proposed implementation (optional)

## Code of Conduct

- Be respectful and inclusive
- Welcome newcomers
- Focus on constructive feedback
- Respect different viewpoints

## Questions?

- Open a [Discussion](https://github.com/your-username/company-celebration/discussions)
- Check existing [Issues](https://github.com/your-username/company-celebration/issues)

Thank you for contributing! 🎉
