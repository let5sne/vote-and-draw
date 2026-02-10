# Security Policy

## Reporting a Vulnerability

We take the security of this project seriously. If you discover a security vulnerability, please follow these steps:

### How to Report

**Please do NOT report security vulnerabilities through public GitHub issues.**

Instead, please report them via one of the following methods:

1. **Email**: Send details to [your-security-email@example.com]
2. **GitHub Security Advisory**: Use the [GitHub Security Advisory](https://github.com/your-username/company-celebration/security/advisories/new) feature

### What to Include

When reporting a vulnerability, please include:

- Description of the vulnerability
- Steps to reproduce the issue
- Potential impact
- Suggested fix (if any)
- Your contact information

### Response Timeline

- **Initial Response**: Within 48 hours
- **Status Update**: Within 7 days
- **Fix Timeline**: Depends on severity, typically within 30 days

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| Latest  | :white_check_mark: |
| < 1.0   | :x:                |

## Security Best Practices

When deploying this application:

1. **Environment Variables**: Never commit `.env` files with real credentials
2. **Database**: Use strong passwords and restrict access
3. **CORS**: Configure allowed origins properly
4. **JWT Secrets**: Use cryptographically secure random strings
5. **HTTPS**: Always use HTTPS in production
6. **Updates**: Keep dependencies up to date

## Known Security Considerations

- This application handles user data (names, avatars). Ensure compliance with data protection regulations.
- WeChat OAuth integration requires proper configuration of redirect URIs.
- Admin access codes should be rotated regularly.

## Acknowledgments

We appreciate the security research community's efforts in responsibly disclosing vulnerabilities.
