const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:9000';

export interface NodeInfo {
    node_id: string;
    addr: string;
    status: string;
}

export interface ClusterStatus {
    node_id: string;
    members: NodeInfo[];
    total: number;
}

export interface HealthStatus {
    status: string;
    node_id: string;
    uptime_seconds: number;
    timestamp: string;
}

export interface RingNode {
    id: string;
    address: string;
    virtual_nodes: number[];
}

export interface KeyValue {
    key: string;
    value: string;
    version?: number;
}

export async function getClusterStatus(): Promise<ClusterStatus> {
    const res = await fetch(`${API}/api/v1/cluster/status`);
    if (!res.ok) throw new Error('Failed to fetch cluster status');
    return res.json();
}

export async function getHealth(): Promise<HealthStatus> {
    const res = await fetch(`${API}/health`);
    if (!res.ok) throw new Error('Failed to fetch health');
    return res.json();
}

export async function getRingStatus(): Promise<{ nodes: RingNode[]; total_nodes: number }> {
    const res = await fetch(`${API}/cluster/ring`);
    if (!res.ok) throw new Error('Failed to fetch ring status');
    return res.json();
}

export async function getKey(key: string): Promise<{ key: string; value: string } | null> {
    const res = await fetch(`${API}/api/v1/kv/${encodeURIComponent(key)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('Failed to fetch key');
    return res.json();
}

export async function setKey(key: string, value: string): Promise<void> {
    const res = await fetch(`${API}/api/v1/kv`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value }),
    });
    if (!res.ok) throw new Error('Failed to set key');
}

export async function deleteKey(key: string): Promise<void> {
    const res = await fetch(`${API}/api/v1/kv/${encodeURIComponent(key)}`, {
        method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete key');
}

export async function getMetrics(): Promise<string> {
    const res = await fetch(`${API}/metrics`);
    if (!res.ok) throw new Error('Failed to fetch metrics');
    return res.text();
}

export interface KeyInfo {
    key: string;
    value: string;
    timestamp?: object;
}

export interface ListKeysResponse {
    keys: KeyInfo[];
    total: number;
}

export async function listKeys(options?: {
    prefix?: string;
    sort?: 'asc' | 'desc';
    limit?: number
}): Promise<ListKeysResponse> {
    const params = new URLSearchParams();
    if (options?.prefix) params.set('prefix', options.prefix);
    if (options?.sort) params.set('sort', options.sort);
    if (options?.limit) params.set('limit', options.limit.toString());

    const url = `${API}/api/v1/keys${params.toString() ? '?' + params.toString() : ''}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to list keys');
    return res.json();
}
