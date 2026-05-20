# Node NotReady Remediation Runbook

## Overview
Steps to diagnose and recover nodes that are in NotReady state in OpenShift/Kubernetes.

## Symptoms
- Node shows as "NotReady" in `oc get nodes`
- Pods being evicted from the node
- Workloads not scheduling on the node

## Common Causes
1. kubelet service stopped or crashed
2. Network connectivity issues
3. Disk pressure (disk full)
4. Memory pressure
5. System resource exhaustion

## Diagnostic Steps

### Step 1: Check Node Status
```bash
oc get nodes
oc describe node <node-name>
```

Look for:
- Node conditions (DiskPressure, MemoryPressure, PIDPressure)
- Last heartbeat time
- Taints

### Step 2: SSH to Node (if accessible)
```bash
oc debug node/<node-name>
chroot /host
```

### Step 3: Check kubelet Status
```bash
systemctl status kubelet
journalctl -u kubelet -f
```

### Step 4: Check System Resources
```bash
df -h              # Disk usage
free -h            # Memory usage
top                # CPU and process overview
```

### Step 5: Check Network
```bash
ping 8.8.8.8
curl -k https://api.<cluster>:6443/healthz
```

## Remediation Actions

### For kubelet Issues
```bash
systemctl restart kubelet
systemctl enable kubelet
```

### For Disk Pressure
```bash
# Clean up docker/podman images
crictl rmi --prune

# Clean up old logs
journalctl --vacuum-time=2d

# Check and clean /var/lib/containers or /var/lib/docker
```

### For Memory Pressure
```bash
# Identify memory-heavy processes
ps aux --sort=-%mem | head -n 10

# Consider evicting non-critical pods
oc adm drain <node-name> --ignore-daemonsets --delete-emptydir-data
```

### For Network Issues
```bash
# Restart network services
systemctl restart NetworkManager

# Check OVN/SDN pods on the node
oc get pods -n openshift-sdn -o wide | grep <node-name>
oc get pods -n openshift-ovn-kubernetes -o wide | grep <node-name>
```

## Recovery Steps

### 1. Drain Node (if replacing)
```bash
oc adm drain <node-name> --ignore-daemonsets --delete-emptydir-data
```

### 2. Reboot Node (if issues persist)
```bash
systemctl reboot
```

### 3. Uncordon Node (after recovery)
```bash
oc adm uncordon <node-name>
```

## Prevention
- Set up monitoring and alerts for node conditions
- Configure log rotation properly
- Implement resource quotas and limits
- Regular health checks

## For ARO/ROSA
- Check Azure/AWS console for VM health
- Verify NIC and disk health
- Check cloud provider events

## Escalation
- If node doesn't recover after reboot, consider replacement
- For managed services (ARO/ROSA), open support ticket with Red Hat
- Collect must-gather before escalation:
  ```bash
  oc adm must-gather
  ```
