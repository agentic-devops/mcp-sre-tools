# CrashLoopBackOff Remediation Runbook

## Overview
This runbook provides steps to diagnose and remediate pods stuck in CrashLoopBackOff state.

## Common Causes

### 1. Application Error
- Application exits immediately due to code errors
- Missing dependencies or libraries
- Incorrect application configuration

### 2. Resource Constraints
- Insufficient memory limits
- CPU throttling
- Disk space issues

### 3. Configuration Issues
- Missing or incorrect environment variables
- ConfigMap or Secret not mounted properly
- Incorrect volume mounts

### 4. Image Issues
- Wrong image tag
- Image pull errors
- Architecture mismatch (amd64 vs arm64)

## Diagnostic Steps

### Step 1: Check Pod Logs
```bash
oc logs <pod-name> -n <namespace>
oc logs <pod-name> -n <namespace> --previous
```

### Step 2: Describe Pod
```bash
oc describe pod <pod-name> -n <namespace>
```
Look for:
- Events section for errors
- Container state and restart count
- Resource limits

### Step 3: Check Events
```bash
oc get events -n <namespace> --sort-by='.lastTimestamp'
```

### Step 4: Verify Resources
```bash
oc get pod <pod-name> -n <namespace> -o yaml | grep -A 5 resources
```

## Remediation Actions

### For Application Errors
1. Review application logs for stack traces
2. Verify environment variables: `oc set env deploy/<name> --list`
3. Check ConfigMaps and Secrets are correctly mounted
4. Test the container locally if possible

### For Resource Issues
1. Increase memory limits:
   ```bash
   oc set resources deploy/<name> --limits=memory=512Mi
   ```
2. Adjust CPU requests/limits if needed
3. Check node resources: `oc describe node <node-name>`

### For Image Issues
1. Verify image exists: `oc get deploy/<name> -o jsonpath='{.spec.template.spec.containers[0].image}'`
2. Check image pull secrets
3. Try pulling image manually on the node

### For Persistent Issues
1. Scale deployment to 0: `oc scale deploy/<name> --replicas=0`
2. Fix the underlying issue
3. Scale back up: `oc scale deploy/<name> --replicas=1`

## Prevention
- Set appropriate resource requests and limits
- Use readiness and liveness probes correctly
- Test configurations in dev before prod
- Monitor application metrics

## Escalation
If issue persists after following this runbook:
- Check application team documentation
- Engage application owner
- Create incident ticket with logs and describe output
