#!/usr/bin/env node

/**
 * Test client for MCP OpenShift Agent
 * This is a simple CLI to test the MCP server tools
 */

import { createClient } from './openshift/client.js';
import { getDefaultCluster, listClusters } from './utils/cluster-config.js';
import { analyze, generateIncidentReport } from './agents/sre-copilot.js';
import { getRetriever } from './rag/retriever.js';
import logger from './utils/logger.js';
import dotenv from 'dotenv';

dotenv.config();

async function testClusterConnection() {
  console.log('\n=== Testing Cluster Connection ===\n');

  try {
    const clusters = listClusters();
    console.log(`Found ${clusters.length} configured clusters:`);
    clusters.forEach(c => {
      console.log(`  - ${c.name} (${c.type})`);
    });

    const cluster = getDefaultCluster();
    console.log(`\nConnecting to default cluster: ${cluster.name}...`);

    const client = createClient(cluster);

    // Test basic connectivity
    console.log('\nFetching nodes...');
    const nodes = await client.getNodes();
    console.log(`✓ Found ${nodes.length} nodes`);
    nodes.forEach(node => {
      const ready = node.status.conditions?.find(c => c.type === 'Ready');
      const status = ready?.status === 'True' ? '✓ Ready' : '✗ NotReady';
      console.log(`  ${status}: ${node.metadata.name}`);
    });

    // Test namespaces
    console.log('\nFetching namespaces...');
    const namespaces = await client.getNamespaces();
    console.log(`✓ Found ${namespaces.length} namespaces`);

    // Test pods in default namespace
    console.log('\nFetching pods in default namespace...');
    const pods = await client.getPods('default');
    console.log(`✓ Found ${pods.length} pods in default namespace`);

    return { client, cluster, nodes, namespaces, pods };
  } catch (error) {
    console.error('✗ Connection test failed:', error.message);
    throw error;
  }
}

async function testRAG() {
  console.log('\n=== Testing RAG System ===\n');

  try {
    const retriever = getRetriever();

    console.log('Testing document retrieval...');
    const docs = retriever.retrieve('crashloop pod container restart');
    console.log(`✓ Retrieved ${docs.length} relevant documents`);

    docs.forEach((doc, i) => {
      console.log(`  ${i + 1}. ${doc.title} (${doc.category}) - Relevance: ${doc.relevance}`);
    });

    const categories = retriever.getCategories();
    console.log(`\n✓ Document categories:`);
    categories.forEach(cat => {
      console.log(`  - ${cat.name}: ${cat.count} documents`);
    });

    return { retriever, docs };
  } catch (error) {
    console.error('✗ RAG test failed:', error.message);
    throw error;
  }
}

async function testSREAnalysis() {
  console.log('\n=== Testing SRE Analysis Engine ===\n');

  try {
    const cluster = getDefaultCluster();
    const client = createClient(cluster);

    // Gather cluster data
    console.log('Gathering cluster data...');
    const [nodes, namespaces] = await Promise.all([
      client.getNodes(),
      client.getNamespaces()
    ]);

    // Get all pods across namespaces
    const allPods = [];
    for (const ns of namespaces.slice(0, 5)) { // Limit to first 5 for testing
      const pods = await client.getPods(ns.metadata.name);
      allPods.push(...pods);
    }

    // Filter failing pods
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

    const clusterData = {
      nodes: nodes.map(n => ({
        name: n.metadata.name,
        status: n.status.conditions?.find(c => c.type === 'Ready')?.status
      })),
      failingPods: failingPods.map(p => ({
        name: p.metadata.name,
        namespace: p.metadata.namespace,
        phase: p.status.phase,
        containerStates: p.status.containerStatuses
      }))
    };

    console.log(`Analyzing cluster with ${nodes.length} nodes and ${allPods.length} pods...`);

    // Get relevant docs
    const retriever = getRetriever();
    const ragDocs = retriever.retrieve('cluster health node pod status');

    // Run analysis
    const analysis = await analyze(clusterData, ragDocs);

    console.log('\n=== Analysis Results ===');
    console.log(`Severity: ${analysis.severity.toUpperCase()}`);
    console.log(`Summary: ${analysis.summary}`);

    if (analysis.issues.length > 0) {
      console.log(`\nIssues Detected (${analysis.issues.length}):`);
      analysis.issues.forEach((issue, i) => {
        console.log(`  ${i + 1}. [${issue.severity.toUpperCase()}] ${issue.message}`);
      });
    }

    if (analysis.recommendations.length > 0) {
      console.log(`\nRecommendations:`);
      analysis.recommendations.forEach((rec, i) => {
        console.log(`  ${i + 1}. ${rec}`);
      });
    }

    // Generate incident report
    const report = generateIncidentReport(analysis, cluster.name);
    console.log('\n✓ Incident report generated');

    return { analysis, report };
  } catch (error) {
    console.error('✗ SRE analysis test failed:', error.message);
    throw error;
  }
}

async function runAllTests() {
  console.log('╔════════════════════════════════════════╗');
  console.log('║  MCP OpenShift Agent - Test Suite     ║');
  console.log('╚════════════════════════════════════════╝');

  try {
    // Test 1: Cluster connection
    await testClusterConnection();

    // Test 2: RAG system
    await testRAG();

    // Test 3: SRE analysis
    await testSREAnalysis();

    console.log('\n╔════════════════════════════════════════╗');
    console.log('║  ✓ All Tests Passed Successfully!     ║');
    console.log('╚════════════════════════════════════════╝\n');
  } catch (error) {
    console.log('\n╔════════════════════════════════════════╗');
    console.log('║  ✗ Tests Failed                        ║');
    console.log('╚════════════════════════════════════════╝\n');
    console.error('Error:', error.message);
    process.exit(1);
  }
}

// Run tests
runAllTests();
