# CrashLoopBackOff Troubleshooting

## Symptoms
- Pods restarting repeatedly

## AI Reasoning Steps

1. Fetch pod logs
2. Inspect events
3. Verify image pull
4. Check secrets
5. Validate resources

## Commands

```bash
oc logs <pod>
oc describe pod <pod>
```

## Suggested Remediation
- Restart deployment
- Fix image pull secret
- Increase memory limits
