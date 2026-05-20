import fs from 'fs';
import path from 'path';
import logger from '../utils/logger.js';

/**
 * Simple file-based RAG retriever
 * For production, integrate with ChromaDB, Weaviate, or similar
 */
export class RAGRetriever {
  constructor(ragBasePath = './rag') {
    this.ragBasePath = ragBasePath;
    this.documents = [];
    this.loadDocuments();
  }

  loadDocuments() {
    try {
      const categories = ['runbooks', 'incidents', 'sop', 'architecture'];

      categories.forEach(category => {
        const categoryPath = path.join(this.ragBasePath, category);

        if (fs.existsSync(categoryPath)) {
          const files = fs.readdirSync(categoryPath);

          files.forEach(file => {
            if (file.endsWith('.md') || file.endsWith('.txt')) {
              const filePath = path.join(categoryPath, file);
              const content = fs.readFileSync(filePath, 'utf8');

              this.documents.push({
                id: `${category}/${file}`,
                category,
                title: file.replace(/\.(md|txt)$/, ''),
                content,
                metadata: {
                  path: filePath,
                  size: content.length
                }
              });
            }
          });
        }
      });

      logger.info(`Loaded ${this.documents.length} documents from RAG knowledge base`);
    } catch (error) {
      logger.warn('Failed to load RAG documents', { error: error.message });
    }
  }

  /**
   * Simple keyword-based retrieval
   * For production: Use vector embeddings and semantic search
   */
  retrieve(query, limit = 5) {
    const queryLower = query.toLowerCase();
    const keywords = queryLower.split(/\s+/).filter(w => w.length > 3);

    const scored = this.documents.map(doc => {
      const contentLower = doc.content.toLowerCase();
      const titleLower = doc.title.toLowerCase();

      let score = 0;

      // Score by keyword matches
      keywords.forEach(keyword => {
        const titleMatches = (titleLower.match(new RegExp(keyword, 'g')) || []).length;
        const contentMatches = (contentLower.match(new RegExp(keyword, 'g')) || []).length;

        score += titleMatches * 10; // Title matches worth more
        score += contentMatches;
      });

      return { ...doc, score, relevance: score > 10 ? 'high' : score > 3 ? 'medium' : 'low' };
    });

    // Filter and sort
    const relevant = scored
      .filter(doc => doc.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    logger.info(`Retrieved ${relevant.length} relevant documents for query: "${query}"`);

    return relevant;
  }

  /**
   * Retrieve by category
   */
  retrieveByCategory(category, limit = 10) {
    return this.documents
      .filter(doc => doc.category === category)
      .slice(0, limit);
  }

  /**
   * Get document by ID
   */
  getDocument(id) {
    return this.documents.find(doc => doc.id === id);
  }

  /**
   * List all categories
   */
  getCategories() {
    const categories = [...new Set(this.documents.map(doc => doc.category))];
    return categories.map(cat => ({
      name: cat,
      count: this.documents.filter(doc => doc.category === cat).length
    }));
  }
}

// Create singleton instance
let retrieverInstance = null;

export function getRetriever() {
  if (!retrieverInstance) {
    retrieverInstance = new RAGRetriever();
  }
  return retrieverInstance;
}

// Legacy export for compatibility
export async function retrieve(query, limit = 5) {
  const retriever = getRetriever();
  return retriever.retrieve(query, limit);
}

export default { retrieve, getRetriever, RAGRetriever };
