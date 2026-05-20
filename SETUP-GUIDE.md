# MCP OpenShift Enterprise Agent - Setup Guide

## Project Structure

```
mcp-openshift-agent-enterprise/
├── src/
│   ├── index.js                 # MCP Server entry point
│   ├── mcp/tools.js             # MCP tool definitions
│   ├── openshift/client.js      # OpenShift/K8s client wrapper
│   ├── agents/sre-copilot.js    # AI SRE analysis engine
│   ├── rag/retriever.js         # RAG knowledge retrieval
│   ├── utils/
│   │   ├── logger.js            # Winston logging
│   │   └── cluster-config.js    # Cluster configuration loader
│   └── test-client.js           # Test suite
├── rag/
│   ├── runbooks/                # Operational runbooks
│   ├── sop/                     # Standard operating procedures
│   ├── incidents/               # Past incident reports
│   └── architecture/            # Architecture docs
├── config/
│   └── clusters.json            # Cluster configuration
├── .env                         # Environment variables (not committed)
└── logs/                        # Application logs

## Setup Steps

### 1. ✅ Dependencies Installed
Already completed via bootstrap script.

### 2. Configure Cluster Access

You need to provide the **full API URLs** for your clusters. You can find these by:

#### For ARO (Azure Red Hat OpenShift):
```bash
az aro show --name <cluster-name> --resource-group <resource-group> --query apiserverProfile.url -o tsv
```

Or from the Azure Portal:
- Navigate to your ARO cluster
- Copy the "API server URL" from the Overview page

#### For ROSA HCP:
```bash
rosa describe cluster -c <cluster-name> | grep "API URL"
```

Or from the OpenShift Console:
- Click on your username → "Copy login command"
- The API URL will be visible there

#### Quick Test:
Once you have the API URL, test it:
```bash
curl -k https://<your-api-url>:6443/healthz
```

### 3. Update Configuration Files

#### Update `.env` file:
```bash
# ARO Cluster
ARO_API_URL=https://api.cwooley-aro-batch.<location>.aroapp.io:6443

# ROSA HCP Cluster  
HCP_API_URL=https://api.<cluster-name>.<region>.openshiftapps.com:6443

# LLM API Keys (optional for basic testing)
OPENAI_API_KEY=sk-your-key-here
```

#### Update `config/clusters.json`:
The API URLs will be automatically populated from .env file.

### 4. Test Cluster Connectivity

Run the test suite:
```bash
npm test
```

This will:
- ✓ Connect to your clusters
- ✓ List nodes and their status
- ✓ Test RAG document retrieval
- ✓ Run SRE analysis

### 5. Start MCP Server

```bash
npm start
```

The MCP server will listen for requests via stdio (standard input/output).

## Available MCP Tools

Once running, the following tools are available:

1. **list_clusters** - List all configured clusters
2. **get_cluster_health** - Overall cluster health assessment
3. **get_nodes** - List nodes with resource info
4. **get_pods** - List pods in a namespace
5. **get_failing_pods** - Find pods not in Running state
6. **get_events** - Get recent Kubernetes events
7. **diagnose_crashloop** - Diagnose CrashLoopBackOff issues
8. **get_storage_info** - PVC and storage status
9. **get_cluster_operators** - OpenShift operator status

## Integration with Claude Desktop

To use this MCP server with Claude Desktop, add to your Claude config:

```json
{
  "mcpServers": {
    "openshift-sre": {
      "command": "node",
      "args": ["/full/path/to/mcp-openshift-agent-enterprise/src/index.js"],
      "env": {
        "NODE_ENV": "production"
      }
    }
  }
}
```

## Troubleshooting

### "Cannot connect to cluster"
- Verify API URL is correct
- Check credentials in .env file
- Test with: `oc login <api-url> -u <username> -p <password>`

### "TLS certificate errors"
- The client is configured with `skipTLSVerify: true` for dev environments
- For production, obtain proper CA certificates

### "Permission denied"
- Ensure the user has at least read-only cluster access
- Test with: `oc get nodes`

## Security Notes

- ✅ READ_ONLY_MODE is enabled by default
- ✅ Credentials stored in .env (gitignored)
- ✅ Audit logging enabled
- ✅ Rate limiting configured

Never commit:
- .env file
- kubeconfig files
- API keys or tokens

## Next Steps

1. Get your cluster API URLs (see instructions above)
2. Update .env file
3. Run `npm test` to verify connectivity
4. Start using the MCP server with Claude or other LLM tools

## Support

- Check logs in `logs/` directory
- Review cluster configuration in `config/clusters.json`
- See runbooks in `rag/runbooks/` for common issues
