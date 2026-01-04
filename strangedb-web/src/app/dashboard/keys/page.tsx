'use client';

import { useState, useEffect } from 'react';
import { getKey, setKey, deleteKey, listKeys, KeyInfo } from '@/lib/api';
import { Key, Plus, Search, Trash2, Edit3, Check, X, AlertCircle, Loader2, List, ArrowUpDown, RefreshCw } from 'lucide-react';

export default function KeysPage() {
    // List all keys
    const [allKeys, setAllKeys] = useState<KeyInfo[]>([]);
    const [loadingKeys, setLoadingKeys] = useState(true);
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
    const [searchFilter, setSearchFilter] = useState('');

    // Single key operations
    const [searchKey, setSearchKey] = useState('');
    const [foundKey, setFoundKey] = useState<{ key: string; value: string } | null>(null);
    const [searchError, setSearchError] = useState<string | null>(null);
    const [searching, setSearching] = useState(false);

    const [newKey, setNewKey] = useState('');
    const [newValue, setNewValue] = useState('');
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);
    const [createSuccess, setCreateSuccess] = useState(false);

    const [editValue, setEditValue] = useState('');
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);

    const [deleting, setDeleting] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    // Load all keys on mount
    const loadAllKeys = async () => {
        setLoadingKeys(true);
        try {
            const result = await listKeys({ sort: sortOrder });
            setAllKeys(result.keys || []);
        } catch {
            setAllKeys([]);
        }
        setLoadingKeys(false);
    };

    useEffect(() => {
        loadAllKeys();
    }, [sortOrder]);

    const handleSearch = async () => {
        if (!searchKey.trim()) return;
        setSearching(true);
        setSearchError(null);
        setFoundKey(null);

        try {
            const result = await getKey(searchKey.trim());
            if (result) {
                setFoundKey({ key: result.key, value: result.value });
                setEditValue(result.value);
            } else {
                setSearchError(`Key "${searchKey}" not found`);
            }
        } catch {
            setSearchError('Failed to search');
        }
        setSearching(false);
    };

    const handleCreate = async () => {
        if (!newKey.trim() || !newValue.trim()) return;
        setCreating(true);
        setCreateError(null);
        setCreateSuccess(false);

        try {
            await setKey(newKey.trim(), newValue.trim());
            setCreateSuccess(true);
            setNewKey('');
            setNewValue('');
            loadAllKeys(); // Refresh list
            setTimeout(() => setCreateSuccess(false), 3000);
        } catch {
            setCreateError('Failed to create');
        }
        setCreating(false);
    };

    const handleSave = async () => {
        if (!foundKey) return;
        setSaving(true);
        try {
            await setKey(foundKey.key, editValue);
            setFoundKey({ ...foundKey, value: editValue });
            setEditing(false);
            loadAllKeys();
        } catch { }
        setSaving(false);
    };

    const handleDelete = async () => {
        if (!foundKey) return;
        setDeleting(true);
        try {
            await deleteKey(foundKey.key);
            setFoundKey(null);
            setSearchKey('');
            setShowDeleteConfirm(false);
            loadAllKeys();
        } catch { }
        setDeleting(false);
    };

    const handleSelectKey = (key: string) => {
        setSearchKey(key);
        handleSearchByKey(key);
    };

    const handleSearchByKey = async (key: string) => {
        setSearching(true);
        setSearchError(null);
        try {
            const result = await getKey(key);
            if (result) {
                setFoundKey({ key: result.key, value: result.value });
                setEditValue(result.value);
            }
        } catch { }
        setSearching(false);
    };

    // Filter keys by search
    const filteredKeys = allKeys.filter(k =>
        k.key.toLowerCase().includes(searchFilter.toLowerCase())
    );

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <h1 className="text-2xl font-bold text-white">Keys</h1>
                <p className="text-sm text-zinc-400">Browse, create, edit, and delete key-value pairs</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Key List */}
                <div className="lg:col-span-1 bg-zinc-900 rounded-xl border border-zinc-800">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
                        <div className="flex items-center gap-2">
                            <List className="w-4 h-4 text-violet-400" />
                            <h2 className="text-sm font-medium text-white">All Keys ({allKeys.length})</h2>
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                                className="p-1.5 hover:bg-zinc-800 rounded text-zinc-400 hover:text-white"
                                title={`Sort ${sortOrder === 'asc' ? 'Z-A' : 'A-Z'}`}
                            >
                                <ArrowUpDown className="w-4 h-4" />
                            </button>
                            <button
                                onClick={loadAllKeys}
                                disabled={loadingKeys}
                                className="p-1.5 hover:bg-zinc-800 rounded text-zinc-400 hover:text-white"
                            >
                                <RefreshCw className={`w-4 h-4 ${loadingKeys ? 'animate-spin' : ''}`} />
                            </button>
                        </div>
                    </div>

                    {/* Filter */}
                    <div className="px-3 py-2 border-b border-zinc-800">
                        <input
                            type="text"
                            placeholder="Filter keys..."
                            value={searchFilter}
                            onChange={(e) => setSearchFilter(e.target.value)}
                            className="w-full px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                        />
                    </div>

                    <div className="max-h-[400px] overflow-y-auto">
                        {loadingKeys ? (
                            <div className="py-8 text-center">
                                <Loader2 className="w-5 h-5 mx-auto text-violet-500 animate-spin" />
                            </div>
                        ) : filteredKeys.length > 0 ? (
                            <div className="divide-y divide-zinc-800">
                                {filteredKeys.map((k) => (
                                    <button
                                        key={k.key}
                                        onClick={() => handleSelectKey(k.key)}
                                        className={`w-full text-left px-4 py-2.5 hover:bg-zinc-800 transition-colors ${foundKey?.key === k.key ? 'bg-violet-600/20 border-l-2 border-violet-500' : ''
                                            }`}
                                    >
                                        <p className="text-sm text-white font-mono truncate">{k.key}</p>
                                        <p className="text-xs text-zinc-500 truncate">{k.value.substring(0, 30)}{k.value.length > 30 ? '...' : ''}</p>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className="py-8 text-center text-sm text-zinc-500">
                                {searchFilter ? 'No matching keys' : 'No keys found'}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right side - Search/Create/Edit */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Search */}
                    <div className="bg-zinc-900 rounded-xl border border-zinc-800">
                        <div className="flex items-center gap-2 px-4 py-3 border-b border-zinc-800">
                            <Search className="w-4 h-4 text-violet-400" />
                            <h2 className="text-sm font-medium text-white">Search Key</h2>
                        </div>
                        <div className="p-4">
                            <div className="flex gap-2 mb-4">
                                <input
                                    type="text"
                                    value={searchKey}
                                    onChange={(e) => setSearchKey(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                    placeholder="Enter key name..."
                                    className="flex-1 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                                />
                                <button
                                    onClick={handleSearch}
                                    disabled={searching || !searchKey.trim()}
                                    className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-lg text-sm font-medium disabled:opacity-50 flex items-center gap-2"
                                >
                                    {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                                    Search
                                </button>
                            </div>

                            {searchError && (
                                <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg mb-4">
                                    <AlertCircle className="w-4 h-4 text-red-400" />
                                    <p className="text-sm text-red-400">{searchError}</p>
                                </div>
                            )}

                            {foundKey && (
                                <div className="bg-zinc-800 rounded-lg border border-zinc-700">
                                    <div className="flex items-center justify-between px-3 py-2 border-b border-zinc-700">
                                        <div className="flex items-center gap-2">
                                            <Key className="w-4 h-4 text-violet-400" />
                                            <span className="text-sm text-white font-mono">{foundKey.key}</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            {!editing ? (
                                                <>
                                                    <button onClick={() => setEditing(true)} className="p-1.5 hover:bg-zinc-700 rounded">
                                                        <Edit3 className="w-4 h-4 text-blue-400" />
                                                    </button>
                                                    <button onClick={() => setShowDeleteConfirm(true)} className="p-1.5 hover:bg-zinc-700 rounded">
                                                        <Trash2 className="w-4 h-4 text-red-400" />
                                                    </button>
                                                </>
                                            ) : (
                                                <>
                                                    <button onClick={handleSave} disabled={saving} className="p-1.5 hover:bg-green-500/20 rounded">
                                                        {saving ? <Loader2 className="w-4 h-4 text-green-400 animate-spin" /> : <Check className="w-4 h-4 text-green-400" />}
                                                    </button>
                                                    <button onClick={() => { setEditing(false); setEditValue(foundKey.value); }} className="p-1.5 hover:bg-red-500/20 rounded">
                                                        <X className="w-4 h-4 text-red-400" />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    <div className="p-3">
                                        {editing ? (
                                            <textarea
                                                value={editValue}
                                                onChange={(e) => setEditValue(e.target.value)}
                                                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-600 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-violet-500 min-h-[100px] resize-none"
                                            />
                                        ) : (
                                            <pre className="text-sm text-zinc-300 font-mono whitespace-pre-wrap break-all">{foundKey.value}</pre>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Create */}
                    <div className="bg-zinc-900 rounded-xl border border-zinc-800">
                        <div className="flex items-center gap-2 px-4 py-3 border-b border-zinc-800">
                            <Plus className="w-4 h-4 text-green-400" />
                            <h2 className="text-sm font-medium text-white">Create Key</h2>
                        </div>
                        <div className="p-4 space-y-4">
                            <div>
                                <label className="block text-xs text-zinc-400 mb-1.5 uppercase">Key Name</label>
                                <input
                                    type="text"
                                    value={newKey}
                                    onChange={(e) => setNewKey(e.target.value)}
                                    placeholder="e.g., user:1234"
                                    className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500 font-mono"
                                />
                            </div>
                            <div>
                                <label className="block text-xs text-zinc-400 mb-1.5 uppercase">Value</label>
                                <textarea
                                    value={newValue}
                                    onChange={(e) => setNewValue(e.target.value)}
                                    placeholder="Enter value..."
                                    rows={3}
                                    className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500 font-mono resize-none"
                                />
                            </div>

                            {createError && (
                                <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                                    <AlertCircle className="w-4 h-4 text-red-400" />
                                    <p className="text-sm text-red-400">{createError}</p>
                                </div>
                            )}

                            {createSuccess && (
                                <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
                                    <Check className="w-4 h-4 text-green-400" />
                                    <p className="text-sm text-green-400">Key created!</p>
                                </div>
                            )}

                            <button
                                onClick={handleCreate}
                                disabled={creating || !newKey.trim() || !newValue.trim()}
                                className="w-full px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                                Create Key
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Delete Modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
                    <div className="bg-zinc-900 rounded-lg border border-zinc-800 p-5 max-w-sm mx-4">
                        <h3 className="text-lg font-medium text-white mb-2">Delete Key?</h3>
                        <p className="text-sm text-zinc-400 mb-4">
                            Delete <code className="text-violet-400">{foundKey?.key}</code>? This cannot be undone.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button onClick={() => setShowDeleteConfirm(false)} className="px-3 py-1.5 text-sm text-zinc-400 hover:text-white">
                                Cancel
                            </button>
                            <button onClick={handleDelete} disabled={deleting} className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm font-medium disabled:opacity-50 flex items-center gap-2">
                                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
