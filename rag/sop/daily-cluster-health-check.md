# Daily Cluster Health Check SOP

## Purpose
Standard procedure for daily OpenShift cluster health verification.

## Frequency
Once per day, typically at start of business hours.

## Prerequisites
- Access to OpenShift cluster
- `oc` CLI configured
- Monitoring dashboard access

## Procedure

### 1. Check Cluster Operators
```bash
oc get clusteroperators
```

**Expected**: All operators should show AVAILABLE=True, PROGRESSING=False, DEGRADED=False

**Action if Failed**: Investigate specific operator:
```bash
oc describe co/<operator-name>
```

### 2. Check Node Health
```bash
oc get nodes
```

**Expected**: All nodes in Ready status

**Action if Failed**: See "Node NotReady" runbook

### 3. Check Critical Namespaces
```bash
oc get pods -n openshift-etcd
oc get pods -n openshift-apiserver
oc get pods -n openshift-authentication
oc get pods -n openshift-monitoring
```

**Expected**: All pods Running or Completed

**Action if Failed**: Investigate pod issues, check events

### 4. Review Recent Events
```bash
oc get events --all-namespaces --sort-by='.lastTimestamp' | head -n 50
```

**Expected**: No recurring errors or warnings

**Action if Failed**: Investigate events, create tickets if needed

### 5. Check Storage
```bash
oc get pv
oc get pvc --all-namespaces | grep -v Bound
```

**Expected**: All PVs/PVCs in Bound state

**Action if Failed**: Check storage provisioner, verify storage class

### 6. Review Alerts (if Prometheus available)
- Check Prometheus dashboard
- Review firing alerts
- Acknowledge or resolve as appropriate

### 7. Check Resource Utilization
```bash
oc adm top nodes
oc adm top pods -A --sort-by=memory | head -n 20
```

**Expected**: No nodes or pods at >90% resource usage

**Action if Failed**: Consider scaling or optimization

### 8. Verify Backups (if applicable)
- Check etcd backup status
- Verify last backup timestamp
- Test restore procedure monthly

## Documentation
- Log findings in daily operations log
- Create tickets for any issues requiring follow-up
- Update runbooks if new issues discovered

## Escalation
- Critical issues: Page on-call SRE immediately
- High priority: Create incident ticket
- Medium/Low: Add to backlog for next maintenance window

## Automation Opportunities
This SOP can be partially automated using:
- Scheduled jobs to run health checks
- Alerting for failures
- Dashboard for visual health status
