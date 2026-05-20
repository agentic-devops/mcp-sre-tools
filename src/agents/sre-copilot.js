import logger from '../utils/logger.js';

/**
 * AI-powered SRE Analysis Engine
 * Combines cluster data with RAG knowledge to provide insights
 */
export async function analyze(clusterData, ragDocs = []) {
  logger.info('Starting SRE analysis');

  const issues = [];
  const recommendations = [];
  let severity = 'healthy';

  // Analyze nodes
  if (clusterData.nodes) {
    const unhealthyNodes = clusterData.nodes.filter(n => n.status !== 'True');
    if (unhealthyNodes.length > 0) {
      issues.push({
        type: 'node_health',
        severity: 'critical',
        message: `${unhealthyNodes.length} nodes are not ready`,
        nodes: unhealthyNodes.map(n => n.name)
      });
      recommendations.push('Investigate node health issues immediately');
      recommendations.push('Check kubelet logs on affected nodes');
      severity = 'critical';
    }
  }

  // Analyze pods
  if (clusterData.failingPods && clusterData.failingPods.length > 0) {
    const crashloopPods = clusterData.failingPods.filter(p =>
      p.containerStates?.some(c => c.state?.waiting?.reason === 'CrashLoopBackOff')
    );

    if (crashloopPods.length > 0) {
      issues.push({
        type: 'pod_crashloop',
        severity: 'high',
        message: `${crashloopPods.length} pods in CrashLoopBackOff`,
        pods: crashloopPods.map(p => `${p.namespace}/${p.name}`)
      });
      recommendations.push('Review pod logs for crash reasons');
      recommendations.push('Check resource limits and requests');
      recommendations.push('Verify container image availability');
      severity = severity === 'critical' ? 'critical' : 'high';
    }

    const pendingPods = clusterData.failingPods.filter(p => p.phase === 'Pending');
    if (pendingPods.length > 0) {
      issues.push({
        type: 'pod_pending',
        severity: 'medium',
        message: `${pendingPods.length} pods stuck in Pending state`,
        pods: pendingPods.map(p => `${p.namespace}/${p.name}`)
      });
      recommendations.push('Check node resources (CPU/memory/disk)');
      recommendations.push('Verify PVC availability if applicable');
      recommendations.push('Check for scheduling constraints');
      if (severity === 'healthy') severity = 'medium';
    }
  }

  // Analyze cluster operators (OpenShift specific)
  if (clusterData.operators) {
    const degradedOps = clusterData.operators.filter(op => op.degraded || !op.available);
    if (degradedOps.length > 0) {
      issues.push({
        type: 'operator_degraded',
        severity: 'high',
        message: `${degradedOps.length} cluster operators degraded`,
        operators: degradedOps.map(op => op.name)
      });
      recommendations.push('Check cluster operator status with: oc get co');
      recommendations.push('Review operator logs for errors');
      severity = severity === 'critical' ? 'critical' : 'high';
    }
  }

  // Analyze storage
  if (clusterData.pvcs) {
    const pendingPVCs = clusterData.pvcs.filter(pvc => pvc.status !== 'Bound');
    if (pendingPVCs.length > 0) {
      issues.push({
        type: 'storage_issue',
        severity: 'medium',
        message: `${pendingPVCs.length} PVCs not bound`,
        pvcs: pendingPVCs.map(pvc => `${pvc.namespace}/${pvc.name}`)
      });
      recommendations.push('Verify storage class availability');
      recommendations.push('Check PV provisioner status');
      if (severity === 'healthy') severity = 'medium';
    }
  }

  // Incorporate RAG knowledge
  if (ragDocs.length > 0) {
    logger.info(`Incorporating ${ragDocs.length} relevant documents from knowledge base`);
    recommendations.push('Refer to runbooks and SOPs for detailed remediation steps');
  }

  // Generate summary
  const summary = severity === 'healthy'
    ? 'Cluster is healthy with no critical issues detected'
    : `Cluster health: ${severity.toUpperCase()} - ${issues.length} issue(s) detected`;

  return {
    timestamp: new Date().toISOString(),
    severity,
    summary,
    issues,
    recommendations: [...new Set(recommendations)], // Remove duplicates
    ragDocuments: ragDocs.map(doc => ({
      title: doc.title,
      relevance: doc.relevance || 'medium'
    })),
    nextSteps: generateNextSteps(severity, issues)
  };
}

function generateNextSteps(severity, issues) {
  const steps = [];

  if (severity === 'critical') {
    steps.push('IMMEDIATE ACTION REQUIRED');
    steps.push('1. Check cluster nodes health');
    steps.push('2. Review recent changes or deployments');
    steps.push('3. Engage on-call SRE team if needed');
  } else if (severity === 'high') {
    steps.push('Attention needed within 1 hour');
    steps.push('1. Investigate reported issues');
    steps.push('2. Check application logs');
    steps.push('3. Monitor for escalation');
  } else if (severity === 'medium') {
    steps.push('Address during business hours');
    steps.push('1. Review warnings and optimize');
    steps.push('2. Plan remediation in next maintenance window');
  } else {
    steps.push('Continue normal monitoring');
    steps.push('Regular health checks are recommended');
  }

  return steps;
}

/**
 * Generate incident report from analysis
 */
export function generateIncidentReport(analysis, clusterName) {
  const report = {
    cluster: clusterName,
    timestamp: analysis.timestamp,
    severity: analysis.severity,
    title: `Cluster Health Report - ${analysis.severity.toUpperCase()}`,
    summary: analysis.summary,
    detectedIssues: analysis.issues.length,
    issues: analysis.issues,
    recommendations: analysis.recommendations,
    nextSteps: analysis.nextSteps
  };

  logger.info('Incident report generated', { cluster: clusterName, severity: analysis.severity });

  return report;
}

export default { analyze, generateIncidentReport };
