import { Template } from '../../types';

/**
 * Template cache
 */
export class TemplateCache {
  private cache: Map<string, Template> = new Map();
  private timestamp: Map<string, number> = new Map();
  private ttl: number;

  constructor(ttl: number = 5 * 60 * 1000) {
    // Default cache 5 minutes
    this.ttl = ttl;
  }

  /**
   * Get cache
   */
  get(key: string): Template | undefined {
    const cached = this.cache.get(key);
    const timestamp = this.timestamp.get(key);

    if (!cached || !timestamp) {
      return undefined;
    }

    // Check if expired
    if (Date.now() - timestamp > this.ttl) {
      this.delete(key);
      return undefined;
    }

    return cached;
  }

  /**
   * Set cache
   */
  set(key: string, template: Template): void {
    this.cache.set(key, template);
    this.timestamp.set(key, Date.now());
  }

  /**
   * Delete cache
   */
  delete(key: string): boolean {
    this.timestamp.delete(key);
    return this.cache.delete(key);
  }

  /**
   * Clear cache
   */
  clear(): void {
    this.cache.clear();
    this.timestamp.clear();
  }

  /**
   * Check if exists
   */
  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  /**
   * Get all cache keys
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * Get cache size
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Clean up expired cache
   */
  cleanup(): number {
    let removed = 0;
    const now = Date.now();

    for (const [key, timestamp] of this.timestamp.entries()) {
      if (now - timestamp > this.ttl) {
        this.delete(key);
        removed++;
      }
    }

    return removed;
  }

  /**
   * Get TTL
   */
  getTTL(): number {
    return this.ttl;
  }

  /**
   * Set TTL
   */
  setTTL(ttl: number): void {
    this.ttl = ttl;
  }
}
