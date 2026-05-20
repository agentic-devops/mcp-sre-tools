import fs from 'fs';
import dotenv from 'dotenv';
import logger from './logger.js';

dotenv.config();

export function loadClusterConfig() {
  try {
    const configPath = './config/clusters.json';
    const configContent = fs.readFileSync(configPath, 'utf8');

    // Replace environment variable placeholders
    const resolvedConfig = configContent
      .replace(/\$\{(\w+)\}/g, (match, varName) => {
        return process.env[varName] || match;
      });

    const config = JSON.parse(resolvedConfig);
    logger.info(`Loaded configuration for ${config.clusters.length} clusters`);

    return config;
  } catch (error) {
    logger.error('Failed to load cluster configuration', { error: error.message });
    throw error;
  }
}

export function getClusterByName(name) {
  const config = loadClusterConfig();
  const cluster = config.clusters.find(c => c.name === name);

  if (!cluster) {
    throw new Error(`Cluster "${name}" not found in configuration`);
  }

  if (!cluster.enabled) {
    throw new Error(`Cluster "${name}" is disabled`);
  }

  return cluster;
}

export function getDefaultCluster() {
  const config = loadClusterConfig();
  return getClusterByName(config.defaultCluster);
}

export function listClusters() {
  const config = loadClusterConfig();
  return config.clusters.filter(c => c.enabled);
}
