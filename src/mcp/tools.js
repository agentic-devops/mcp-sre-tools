import { createClient } from '../openshift/client.js';
import { getClusterByName, getDefaultCluster, listClusters } from '../utils/cluster-config.js';
import logger from '../utils/logger.js';

export const tools = [
  {
    name: 'list_clusters',
    description: 'List all available OpenShift clusters',
    inputSchema: {
      type: 'object',
      properties: {},
      required: []
    }
  },
  {
    name: 'get_cluster_health',
    description: 'Get overall health status of an OpenShift cluster including nodes, operators, and critical workloads',
    inputSchema: {
      type: 'object',
      properties: {
        cluster: {
          type: 'string',
          description: 'Cluster name (optional, uses default if not specified)'
        }
      }
    }
  },
  {
    name: 'get_nodes',
    description: 'List all nodes in the cluster with status and resource information',
    inputSchema: {
      type: 'object',
      properties: {
        cluster: {
          type: 'string',
          description: 'Cluster name'
        }
      }
    }
  },
  {
    name: 'get_pods',
    description: 'List pods in a namespace with their status',
    inputSchema: {
      type: 'object',
      properties: {
        cluster: {
          type: 'string',
          description: 'Cluster name'
        },
        namespace: {
          type: 'string',
          description: 'Kubernetes namespace (default: all namespaces)',
          default: 'default'
        }
      },
      required: ['namespace']
    }
  },
  {
    name: 'get_failing_pods',
    description: 'Get pods that are not in Running state (CrashLoopBackOff, Error, Pending, etc.)',
    inputSchema: {
      type: 'object',
      properties: {
        cluster: {
          type: 'string',
          description: 'Cluster name'
        },
        namespace: {
          type: 'string',
          description: 'Kubernetes namespace (optional, checks all if not specified)'
        }
      }
    }
  },
  {
    name: 'get_events',
    description: 'Get recent Kubernetes events for troubleshooting',
    inputSchema: {
      type: 'object',
      properties: {
        cluster: {
          type: 'string',
          description: 'Cluster name'
        },
        namespace: {
          type: 'string',
          description: 'Kubernetes namespace',
          default: 'default'
        },
        limit: {
          type: 'number',
          description: 'Maximum number of events to return',
          default: 50
        }
      },
      required: ['namespace']
    }
  },
  {
    name: 'diagnose_crashloop',
    description: 'Diagnose a pod in CrashLoopBackOff state and provide remediation suggestions',
    inputSchema: {
      type: 'object',
      properties: {
        cluster: {
          type: 'string',
          description: 'Cluster name'
        },
        namespace: {
          type: 'string',
          description: 'Kubernetes namespace'
        },
        podName: {
          type: 'string',
          description: 'Pod name'
        }
      },
      required: ['namespace', 'podName']
    }
  },
  {
    name: 'get_storage_info',
    description: 'Get storage information including PVCs and their status',
    inputSchema: {
      type: 'object',
      properties: {
        cluster: {
          type: 'string',
          description: 'Cluster name'
        },
        namespace: {
          type: 'string',
          description: 'Kubernetes namespace'
        }
      }
    }
  },
  {
    name: 'get_cluster_operators',
    description: 'Get status of OpenShift cluster operators',
    inputSchema: {
      type: 'object',
      properties: {
        cluster: {
          type: 'string',
          description: 'Cluster name'
        }
      }
    }
  }
];

export async function handleToolCall(name, args) {
  logger.info(`Tool called: ${name}`, { args });

  try {
    switch (name) {
      case 'list_clusters':
        return await listClustersHandler();
      case 'get_cluster_health':
        return await getClusterHealthHandler(args);
      case 'get_nodes':
        return await getNodesHandler(args);
      case 'get_pods':
        return await getPodsHandler(args);
      case 'get_failing_pods':
        return await getFailingPodsHandler(args);
      case 'get_events':
        return await getEventsHandler(args);
      case 'diagnose_crashloop':
        return await diagnoseCrashloopHandler(args);
      case 'get_storage_info':
        return await getStorageInfoHandler(args);
      case 'get_cluster_operators':
        return await getClusterOperatorsHandler(args);
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    logger.error(`Tool execution failed: ${name}`, { error: error.message });
    throw error;
  }
}

async function listClustersHandler() {
  const clusters = listClusters();
  return {
    clusters: clusters.map(c => ({
      name: c.name,
      type: c.type,
      platform: c.platform,
      description: c.description
    }))
  };
}

async function getClusterHealthHandler(args) {
  const cluster = args.cluster ? getClusterByName(args.cluster) : getDefaultCluster();
  const client = createClient(cluster);

  const [nodes, operators, namespaces] = await Promise.all([
    client.getNodes(),
    client.getClusterOperators(),
    client.getNamespaces()
  ]);

  const nodeStatus = nodes.map(node => {
    const conditions = node.status.conditions || [];
    const ready = conditions.find(c => c.type === 'Ready');
    return {
      name: node.metadata.name,
      ready: ready?.status === 'True',
      conditions: conditions.map(c => ({ type: c.type, status: c.status }))
    };
  });

  const unhealthyNodes = nodeStatus.filter(n => !n.ready);

  const operatorStatus = operators.map(op => {
    const conditions = op.status?.conditions || [];
    const available = conditions.find(c => c.type === 'Available');
    const degraded = conditions.find(c => c.type === 'Degraded');

    return {
      name: op.metadata.name,
      available: available?.status === 'True',
      degraded: degraded?.status === 'True'
    };
  });

  const degradedOperators = operatorStatus.filter(op => !op.available || op.degraded);

  return {
    cluster: cluster.name,
    summary: {
      totalNodes: nodes.length,
      readyNodes: nodeStatus.filter(n => n.ready).length,
      unhealthyNodes: unhealthyNodes.length,
      totalOperators: operators.length,
      degradedOperators: degradedOperators.length,
      namespaces: namespaces.length
    },
    health: unhealthyNodes.length === 0 && degradedOperators.length === 0 ? 'Healthy' : 'Degraded',
    issues: {
      nodes: unhealthyNodes,
      operators: degradedOperators
    }
  };
}

async function getNodesHandler(args) {
  const cluster = args.cluster ? getClusterByName(args.cluster) : getDefaultCluster();
  const client = createClient(cluster);
  const nodes = await client.getNodes();

  return {
    cluster: cluster.name,
    nodes: nodes.map(node => ({
      name: node.metadata.name,
      status: node.status.conditions?.find(c => c.type === 'Ready')?.status || 'Unknown',
      roles: node.metadata.labels?.['node-role.kubernetes.io/master'] ? 'master' : 'worker',
      version: node.status.nodeInfo?.kubeletVersion,
      cpu: node.status.capacity?.cpu,
      memory: node.status.capacity?.memory,
      pods: node.status.capacity?.pods
    }))
  };
}

async function getPodsHandler(args) {
  const cluster = args.cluster ? getClusterByName(args.cluster) : getDefaultCluster();
  const client = createClient(cluster);
  const namespace = args.namespace || 'default';

  const pods = await client.getPods(namespace);

  return {
    cluster: cluster.name,
    namespace,
    pods: pods.map(pod => ({
      name: pod.metadata.name,
      namespace: pod.metadata.namespace,
      phase: pod.status.phase,
      ready: pod.status.containerStatuses?.every(c => c.ready) || false,
      restartCount: pod.status.containerStatuses?.reduce((sum, c) => sum + c.restartCount, 0) || 0,
      node: pod.spec.nodeName
    }))
  };
}

async function getFailingPodsHandler(args) {
  const cluster = args.cluster ? getClusterByName(args.cluster) : getDefaultCluster();
  const client = createClient(cluster);

  let allPods = [];
  if (args.namespace) {
    allPods = await client.getPods(args.namespace);
  } else {
    const namespaces = await client.getNamespaces();
    const podPromises = namespaces.map(ns => client.getPods(ns.metadata.name));
    const podArrays = await Promise.all(podPromises);
    allPods = podArrays.flat();
  }

  const failingPods = allPods.filter(pod => {
    const phase = pod.status.phase;
    const containerStatuses = pod.status.containerStatuses || [];
    const hasFailure = containerStatuses.some(c =>
      c.state?.waiting?.reason === 'CrashLoopBackOff' ||
      c.state?.waiting?.reason === 'Error' ||
      c.state?.terminated?.reason === 'Error'
    );

    return phase !== 'Running' || hasFailure;
  });

  return {
    cluster: cluster.name,
    failingPods: failingPods.map(pod => ({
      name: pod.metadata.name,
      namespace: pod.metadata.namespace,
      phase: pod.status.phase,
      reason: pod.status.reason || 'Unknown',
      containerStates: pod.status.containerStatuses?.map(c => ({
        name: c.name,
        ready: c.ready,
        restartCount: c.restartCount,
        state: c.state
      }))
    }))
  };
}

async function getEventsHandler(args) {
  const cluster = args.cluster ? getClusterByName(args.cluster) : getDefaultCluster();
  const client = createClient(cluster);
  const namespace = args.namespace || 'default';
  const limit = args.limit || 50;

  const events = await client.getEvents(namespace, limit);

  return {
    cluster: cluster.name,
    namespace,
    events: events.map(event => ({
      type: event.type,
      reason: event.reason,
      message: event.message,
      involvedObject: {
        kind: event.involvedObject.kind,
        name: event.involvedObject.name
      },
      timestamp: event.lastTimestamp || event.firstTimestamp
    }))
  };
}

async function diagnoseCrashloopHandler(args) {
  const cluster = args.cluster ? getClusterByName(args.cluster) : getDefaultCluster();
  const client = createClient(cluster);

  const pods = await client.getPods(args.namespace);
  const pod = pods.find(p => p.metadata.name === args.podName);

  if (!pod) {
    throw new Error(`Pod ${args.podName} not found in namespace ${args.namespace}`);
  }

  const events = await client.getEvents(args.namespace);
  const podEvents = events.filter(e =>
    e.involvedObject.kind === 'Pod' && e.involvedObject.name === args.podName
  );

  const diagnosis = {
    pod: args.podName,
    namespace: args.namespace,
    phase: pod.status.phase,
    containerStatuses: pod.status.containerStatuses,
    recentEvents: podEvents.slice(0, 10).map(e => ({
      type: e.type,
      reason: e.reason,
      message: e.message
    })),
    recommendations: []
  };

  // Add recommendations based on container states
  pod.status.containerStatuses?.forEach(container => {
    if (container.state?.waiting?.reason === 'CrashLoopBackOff') {
      diagnosis.recommendations.push(
        `Container "${container.name}" is in CrashLoopBackOff. Check logs for errors.`,
        'Verify container image exists and is accessible.',
        'Check for resource limits (CPU/memory).',
        'Review environment variables and configuration.'
      );
    }
  });

  return diagnosis;
}

async function getStorageInfoHandler(args) {
  const cluster = args.cluster ? getClusterByName(args.cluster) : getDefaultCluster();
  const client = createClient(cluster);

  let pvcs = [];
  if (args.namespace) {
    pvcs = await client.getPersistentVolumeClaims(args.namespace);
  } else {
    const namespaces = await client.getNamespaces();
    const pvcPromises = namespaces.map(ns => client.getPersistentVolumeClaims(ns.metadata.name));
    const pvcArrays = await Promise.all(pvcPromises);
    pvcs = pvcArrays.flat();
  }

  return {
    cluster: cluster.name,
    pvcs: pvcs.map(pvc => ({
      name: pvc.metadata.name,
      namespace: pvc.metadata.namespace,
      status: pvc.status.phase,
      capacity: pvc.status.capacity?.storage,
      storageClass: pvc.spec.storageClassName,
      volumeName: pvc.spec.volumeName
    }))
  };
}

async function getClusterOperatorsHandler(args) {
  const cluster = args.cluster ? getClusterByName(args.cluster) : getDefaultCluster();
  const client = createClient(cluster);

  const operators = await client.getClusterOperators();

  return {
    cluster: cluster.name,
    operators: operators.map(op => {
      const conditions = op.status?.conditions || [];
      return {
        name: op.metadata.name,
        version: op.status?.versions?.[0]?.version,
        available: conditions.find(c => c.type === 'Available')?.status === 'True',
        degraded: conditions.find(c => c.type === 'Degraded')?.status === 'True',
        progressing: conditions.find(c => c.type === 'Progressing')?.status === 'True'
      };
    })
  };
}
