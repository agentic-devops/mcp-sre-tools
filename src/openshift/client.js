import k8s from '@kubernetes/client-node';
import https from 'https';
import logger from '../utils/logger.js';

export class OpenShiftClient {
  constructor(cluster) {
    this.cluster = cluster;
    this.kc = new k8s.KubeConfig();
    this.setupClient();
  }

  setupClient() {
    try {
      // If auth type is basic, try to load from default kubeconfig
      // This works if user has done 'oc login' beforehand
      if (this.cluster.auth.type === 'basic') {
        try {
          this.kc.loadFromDefault();

          // Verify the loaded config matches our cluster
          const currentCluster = this.kc.getCurrentCluster();
          if (currentCluster && currentCluster.server === this.cluster.apiUrl) {
            logger.info(`Loaded credentials from kubeconfig for cluster: ${this.cluster.name}`, {
              apiUrl: this.cluster.apiUrl,
              authType: 'kubeconfig'
            });

            // Create API clients
            this.coreV1Api = this.kc.makeApiClient(k8s.CoreV1Api);
            this.appsV1Api = this.kc.makeApiClient(k8s.AppsV1Api);
            this.batchV1Api = this.kc.makeApiClient(k8s.BatchV1Api);
            this.customObjectsApi = this.kc.makeApiClient(k8s.CustomObjectsApi);
            return;
          }
        } catch (kubeconfigError) {
          logger.warn('Could not load from kubeconfig, falling back to manual config', {
            error: kubeconfigError.message
          });
        }
      }

      // Create cluster configuration
      const clusterConfig = {
        name: this.cluster.name,
        server: this.cluster.apiUrl,
        skipTLSVerify: true
      };

      // Create user configuration based on auth type
      let userConfig;
      if (this.cluster.auth.token) {
        // Token-based authentication
        userConfig = {
          name: this.cluster.auth.username || 'token-user',
          token: this.cluster.auth.token
        };
      } else {
        // Username/password authentication not supported by k8s client
        // User must do 'oc login' first or provide a token
        throw new Error(
          `Basic auth (username/password) not supported by Kubernetes client library. ` +
          `Please run: oc login ${this.cluster.apiUrl} -u ${this.cluster.auth.username} -p <password> --insecure-skip-tls-verify=true`
        );
      }

      // Create context
      const contextConfig = {
        name: `${this.cluster.name}-context`,
        cluster: this.cluster.name,
        user: userConfig.name
      };

      // Load configuration
      this.kc.loadFromOptions({
        clusters: [clusterConfig],
        users: [userConfig],
        contexts: [contextConfig],
        currentContext: contextConfig.name
      });

      // Create API clients
      this.coreV1Api = this.kc.makeApiClient(k8s.CoreV1Api);
      this.appsV1Api = this.kc.makeApiClient(k8s.AppsV1Api);
      this.batchV1Api = this.kc.makeApiClient(k8s.BatchV1Api);
      this.customObjectsApi = this.kc.makeApiClient(k8s.CustomObjectsApi);

      logger.info(`OpenShift client initialized for cluster: ${this.cluster.name}`, {
        apiUrl: this.cluster.apiUrl,
        authType: this.cluster.auth.token ? 'token' : 'kubeconfig'
      });
    } catch (error) {
      logger.error(`Failed to initialize OpenShift client for ${this.cluster.name}`, {
        error: error.message,
        stack: error.stack
      });
      throw error;
    }
  }

  async getNodes() {
    try {
      const response = await this.coreV1Api.listNode();
      return response.body.items;
    } catch (error) {
      logger.error('Failed to get nodes', {
        error: error.message,
        statusCode: error.statusCode,
        body: error.body,
        cluster: this.cluster.name
      });
      throw new Error(`Failed to get nodes from ${this.cluster.name}: ${error.message}`);
    }
  }

  async getPods(namespace = 'default') {
    try {
      const response = await this.coreV1Api.listNamespacedPod(namespace);
      return response.body.items;
    } catch (error) {
      logger.error(`Failed to get pods in namespace ${namespace}`, { error: error.message });
      throw error;
    }
  }

  async getNamespaces() {
    try {
      const response = await this.coreV1Api.listNamespace();
      return response.body.items;
    } catch (error) {
      logger.error('Failed to get namespaces', { error: error.message });
      throw error;
    }
  }

  async getEvents(namespace = 'default', limit = 50) {
    try {
      const response = await this.coreV1Api.listNamespacedEvent(namespace);
      return response.body.items.slice(0, limit);
    } catch (error) {
      logger.error(`Failed to get events in namespace ${namespace}`, { error: error.message });
      throw error;
    }
  }

  async getDeployments(namespace = 'default') {
    try {
      const response = await this.appsV1Api.listNamespacedDeployment(namespace);
      return response.body.items;
    } catch (error) {
      logger.error(`Failed to get deployments in namespace ${namespace}`, { error: error.message });
      throw error;
    }
  }

  async getPersistentVolumeClaims(namespace = 'default') {
    try {
      const response = await this.coreV1Api.listNamespacedPersistentVolumeClaim(namespace);
      return response.body.items;
    } catch (error) {
      logger.error(`Failed to get PVCs in namespace ${namespace}`, { error: error.message });
      throw error;
    }
  }

  async getClusterVersion() {
    try {
      const response = await this.customObjectsApi.listClusterCustomObject(
        'config.openshift.io',
        'v1',
        'clusterversions'
      );
      return response.body.items;
    } catch (error) {
      // Not all clusters support this API
      logger.warn('Could not retrieve OpenShift cluster version');
      return [];
    }
  }

  async getClusterOperators() {
    try {
      const response = await this.customObjectsApi.listClusterCustomObject(
        'config.openshift.io',
        'v1',
        'clusteroperators'
      );
      return response.body.items;
    } catch (error) {
      logger.warn('Could not retrieve cluster operators');
      return [];
    }
  }
}

export function createClient(cluster) {
  return new OpenShiftClient(cluster);
}
