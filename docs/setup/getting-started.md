# Getting Started

## Install Podman

Mac:
```bash
brew install podman
podman machine init
podman machine start
```

## Install OpenShift CLI

```bash
brew install openshift-cli
```

## Verify Cluster Access

```bash
oc get nodes
```

---

# Start n8n

```bash
podman run -it --rm -p 5678:5678 docker.io/n8nio/n8n
```
