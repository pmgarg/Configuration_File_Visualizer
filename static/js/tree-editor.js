// Advanced Tree Editor Module
class TreeEditor {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.data = null;
        this.selectedNode = null;
        this.clipboard = null;
    }

    // Initialize the tree with data
    init(data) {
        this.data = data;
        this.render();
        this.attachEventListeners();
    }

    // Convert data to tree nodes
    dataToNodes(data, level = 0) {
        const nodes = [];
        
        if (Array.isArray(data)) {
            data.forEach((item, index) => {
                nodes.push(this.createNode(`[${index}]`, item, 'array-item', level));
            });
        } else if (typeof data === 'object' && data !== null) {
            Object.entries(data).forEach(([key, value]) => {
                nodes.push(this.createNode(key, value, 'object', level));
            });
        }
        
        return nodes;
    }

    // Create a single tree node
    createNode(key, value, type, level) {
        const node = document.createElement('div');
        node.className = 'tree-node';
        node.style.marginLeft = `${level * 20}px`;
        node.dataset.key = key;
        node.dataset.level = level;
        
        const nodeContent = document.createElement('div');
        nodeContent.className = 'tree-item';
        nodeContent.draggable = true;
        
        // Add expand/collapse toggle
        const toggle = document.createElement('span');
        toggle.className = 'tree-toggle';
        
        // Determine if node has children
        const hasChildren = value !== null && typeof value === 'object';
        toggle.textContent = hasChildren ? '▼' : '';
        toggle.onclick = () => this.toggleNode(node);
        
        // Add key
        const keySpan = document.createElement('span');
        keySpan.className = 'tree-key';
        keySpan.textContent = key + ':';
        keySpan.contentEditable = true;
        keySpan.onclick = (e) => e.stopPropagation();
        keySpan.onblur = () => this.updateKey(node, keySpan.textContent);
        
        // Add value or type indicator
        const valueSpan = document.createElement('span');
        if (hasChildren) {
            const typeSpan = document.createElement('span');
            typeSpan.className = 'tree-type';
            typeSpan.textContent = Array.isArray(value) ? 'array' : 'object';
            valueSpan.appendChild(typeSpan);
        } else {
            valueSpan.className = 'tree-value';
            valueSpan.textContent = JSON.stringify(value);
            valueSpan.contentEditable = true;
            valueSpan.onclick = (e) => e.stopPropagation();
            valueSpan.onblur = () => this.updateValue(node, valueSpan.textContent);
        }
        
        // Add action buttons
        const actions = document.createElement('div');
        actions.className = 'tree-actions';
        actions.style.display = 'none';
        actions.innerHTML = `
            <button class="action-btn" onclick="treeEditor.addChild('${key}')">➕</button>
            <button class="action-btn" onclick="treeEditor.deleteNode('${key}')">🗑️</button>
            <button class="action-btn" onclick="treeEditor.copyNode('${key}')">📋</button>
            <button class="action-btn" onclick="treeEditor.pasteNode('${key}')">📥</button>
        `;
        
        // Show actions on hover
        nodeContent.onmouseenter = () => actions.style.display = 'inline-flex';
        nodeContent.onmouseleave = () => actions.style.display = 'none';
        
        // Build node content
        nodeContent.appendChild(toggle);
        nodeContent.appendChild(keySpan);
        nodeContent.appendChild(valueSpan);
        nodeContent.appendChild(actions);
        
        node.appendChild(nodeContent);
        
        // Add children if object/array
        if (hasChildren) {
            const childrenContainer = document.createElement('div');
            childrenContainer.className = 'tree-children';
            const childNodes = this.dataToNodes(value, level + 1);
            childNodes.forEach(child => childrenContainer.appendChild(child));
            node.appendChild(childrenContainer);
        }
        
        // Drag and drop handlers
        nodeContent.ondragstart = (e) => this.handleDragStart(e, node);
        nodeContent.ondragover = (e) => this.handleDragOver(e);
        nodeContent.ondrop = (e) => this.handleDrop(e, node);
        nodeContent.ondragend = (e) => this.handleDragEnd(e);
        
        return node;
    }

    // Toggle node expansion
    toggleNode(node) {
        const toggle = node.querySelector('.tree-toggle');
        const children = node.querySelector('.tree-children');
        
        if (children) {
            const isExpanded = children.style.display !== 'none';
            children.style.display = isExpanded ? 'none' : 'block';
            toggle.textContent = isExpanded ? '▶' : '▼';
        }
    }

    // Add child node
    addChild(parentKey) {
        const newKey = prompt('Enter key for new node:');
        if (!newKey) return;
        
        const newValue = prompt('Enter value (or leave empty for object):');
        const value = newValue ? JSON.parse(newValue) : {};
        
        // Update data structure
        this.updateDataStructure(parentKey, newKey, value);
        this.render();
    }

    // Delete node
    deleteNode(key) {
        if (!confirm(`Delete node "${key}"?`)) return;
        this.removeFromDataStructure(key);
        this.render();
    }

    // Copy node
    copyNode(key) {
        this.clipboard = this.getNodeData(key);
        this.showNotification('Node copied to clipboard');
    }

    // Paste node
    pasteNode(targetKey) {
        if (!this.clipboard) {
            this.showNotification('Nothing to paste');
            return;
        }
        
        const newKey = prompt('Enter key for pasted node:');
        if (!newKey) return;
        
        this.updateDataStructure(targetKey, newKey, this.clipboard);
        this.render();
    }

    // Update key
    updateKey(node, newKey) {
        const oldKey = node.dataset.key;
        newKey = newKey.replace(':', '').trim();
        
        if (oldKey !== newKey) {
            this.renameKey(oldKey, newKey);
            this.render();
        }
    }

    // Update value
    updateValue(node, newValue) {
        try {
            const key = node.dataset.key;
            const parsedValue = JSON.parse(newValue);
            this.updateNodeValue(key, parsedValue);
            this.render();
        } catch (e) {
            this.showNotification('Invalid JSON value', 'error');
        }
    }

    // Drag and drop handlers
    handleDragStart(e, node) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/html', node.innerHTML);
        node.classList.add('dragging');
        this.draggedNode = node;
    }

    handleDragOver(e) {
        if (e.preventDefault) {
            e.preventDefault();
        }
        e.dataTransfer.dropEffect = 'move';
        return false;
    }

    handleDrop(e, targetNode) {
        if (e.stopPropagation) {
            e.stopPropagation();
        }
        
        if (this.draggedNode !== targetNode) {
            // Swap nodes in data structure
            const draggedKey = this.draggedNode.dataset.key;
            const targetKey = targetNode.dataset.key;
            this.swapNodes(draggedKey, targetKey);
            this.render();
        }
        
        return false;
    }

    handleDragEnd(e) {
        const dragging = this.container.querySelectorAll('.dragging');
        dragging.forEach(node => node.classList.remove('dragging'));
    }

    // Helper methods for data manipulation
    updateDataStructure(parentKey, newKey, value) {
        // Implementation for updating nested data structure
        // This would navigate to the parent and add the new key-value pair
    }

    removeFromDataStructure(key) {
        // Implementation for removing from nested data structure
    }

    getNodeData(key) {
        // Implementation for getting node data by key
    }

    renameKey(oldKey, newKey) {
        // Implementation for renaming a key in the data structure
    }

    updateNodeValue(key, value) {
        // Implementation for updating a node's value
    }

    swapNodes(key1, key2) {
        // Implementation for swapping two nodes
    }

    // Show notification
    showNotification(message, type = 'success') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    // Render the tree
    render() {
        this.container.innerHTML = '';
        const nodes = this.dataToNodes(this.data);
        nodes.forEach(node => this.container.appendChild(node));
    }

    // Attach global event listeners
    attachEventListeners() {
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey) {
                switch(e.key) {
                    case 'c':
                        if (this.selectedNode) {
                            this.copyNode(this.selectedNode.dataset.key);
                            e.preventDefault();
                        }
                        break;
                    case 'v':
                        if (this.selectedNode && this.clipboard) {
                            this.pasteNode(this.selectedNode.dataset.key);
                            e.preventDefault();
                        }
                        break;
                    case 'Delete':
                        if (this.selectedNode) {
                            this.deleteNode(this.selectedNode.dataset.key);
                            e.preventDefault();
                        }
                        break;
                }
            }
        });
        
        // Node selection
        this.container.addEventListener('click', (e) => {
            const node = e.target.closest('.tree-node');
            if (node) {
                // Remove previous selection
                this.container.querySelectorAll('.selected').forEach(n => {
                    n.classList.remove('selected');
                });
                
                // Add selection to clicked node
                node.classList.add('selected');
                this.selectedNode = node;
            }
        });
    }

    // Export tree data
    exportData() {
        return this.data;
    }

    // Search functionality
    search(query) {
        const results = [];
        this.searchInData(this.data, query, [], results);
        return results;
    }

    searchInData(data, query, path, results) {
        if (typeof data === 'object' && data !== null) {
            Object.entries(data).forEach(([key, value]) => {
                const currentPath = [...path, key];
                
                if (key.toLowerCase().includes(query.toLowerCase()) ||
                    (typeof value === 'string' && value.toLowerCase().includes(query.toLowerCase()))) {
                    results.push({
                        path: currentPath,
                        key: key,
                        value: value
                    });
                }
                
                if (typeof value === 'object') {
                    this.searchInData(value, query, currentPath, results);
                }
            });
        }
    }
}

// Initialize tree editor
const treeEditor = new TreeEditor('tree-container');

// CSS for additional tree editor styles
const treeEditorStyles = `
    .tree-node.selected > .tree-item {
        background: rgba(99, 102, 241, 0.1);
        border: 2px solid var(--primary);
    }
    
    .tree-actions {
        margin-left: auto;
        display: inline-flex;
        gap: 5px;
    }
    
    .action-btn {
        padding: 4px 8px;
        background: var(--light);
        border: 1px solid var(--border);
        border-radius: 4px;
        cursor: pointer;
        font-size: 0.8rem;
    }
    
    .action-btn:hover {
        background: var(--primary);
        color: white;
    }
    
    .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 8px;
        background: var(--secondary);
        color: white;
        box-shadow: 0 5px 15px rgba(0,0,0,0.2);
        animation: slideIn 0.3s ease;
        z-index: 1000;
    }
    
    .notification.error {
        background: var(--danger);
    }
    
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    .tree-key[contenteditable]:focus,
    .tree-value[contenteditable]:focus {
        background: white;
        outline: 2px solid var(--primary);
        border-radius: 4px;
        padding: 2px 4px;
    }
`;

// Add styles to document
const styleSheet = document.createElement('style');
styleSheet.textContent = treeEditorStyles;
document.head.appendChild(styleSheet);