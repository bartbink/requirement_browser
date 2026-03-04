// DOM Elements
const treeContainer = document.getElementById('tree-container');
const detailsForm = document.getElementById('details-form');
const emptyState = document.getElementById('empty-state');
const detailsActions = document.getElementById('details-actions');

const fileModal = document.getElementById('file-modal');
const btnFileManager = document.getElementById('btn-file-manager');
const btnCloseModal = document.getElementById('btn-close-modal');
const fileList = document.getElementById('file-list');
const inputNewFilename = document.getElementById('input-new-filename');
const btnCreateFile = document.getElementById('btn-create-file');
const currentFileDisplay = document.getElementById('current-file-display');

const deleteModal = document.getElementById('delete-modal');
const btnCloseDelete = document.getElementById('btn-close-delete');
const btnCancelDelete = document.getElementById('btn-cancel-delete');
const btnConfirmDelete = document.getElementById('btn-confirm-delete');
const deleteItemId = document.getElementById('delete-item-id');

const inputNumber = document.getElementById('input-number');
const inputType = document.getElementById('input-type');
const inputCustomTypeGroup = document.getElementById('input-custom-type-group');
const inputCustomType = document.getElementById('input-custom-type');
const inputDesc = document.getElementById('input-desc');
const inputSource = document.getElementById('input-source');
const inputFulfills = document.getElementById('input-fulfills');
const inputMet = document.getElementById('input-met');

const newReqModal = document.getElementById('new-req-modal');
const btnCloseNewReq = document.getElementById('btn-close-new-req');
const btnCancelNewReq = document.getElementById('btn-cancel-new-req');
const btnCreateNewReq = document.getElementById('btn-create-new-req');
const newReqType = document.getElementById('new-req-type');
const newReqCustomTypeGroup = document.getElementById('new-req-custom-type-group');
const newReqCustomType = document.getElementById('new-req-custom-type');

const btnForward = document.getElementById('btn-forward');
const btnReverse = document.getElementById('btn-reverse');
const btnSave = document.getElementById('btn-save');
const btnDelete = document.getElementById('btn-delete');
const btnAddGlobal = document.getElementById('btn-add-global');

const toast = document.getElementById('toast');
const toastMsg = document.getElementById('toast-msg');

// State
let requirements = []; // Array of { Numer, Type, "Requirement/Element": desc, Source, Fulfills }
let currentDirection = 'forward'; // 'forward' | 'reverse'
let selectedNodeId = null;
let activeFilePath = '';

// Initial Data Load
async function loadData() {
    try {
        const response = await fetch('/api/requirements');
        if (!response.ok) throw new Error('Failed to fetch data');
        requirements = await response.json();
        renderTree();

        // Fetch current file info to update header
        await updateFileDisplay();
        updateTypeOptions();
    } catch (error) {
        showToast('Error loading data', true);
        console.error(error);
    }
}

function updateTypeOptions() {
    const defaultTypes = ['Legal', 'Technical', 'Functional', 'Information', 'Operational', 'Security'];
    const customTypes = new Set(requirements.map(r => r.Type).filter(t => t && !defaultTypes.includes(t) && t !== 'Other'));

    const allTypes = [...defaultTypes, ...Array.from(customTypes).sort(), 'Other'];
    const optsHtml = allTypes.map(t => `<option value="${t}">${t}</option>`).join('');

    const currentInputVal = inputType.value;
    inputType.innerHTML = optsHtml;
    if (currentInputVal && allTypes.includes(currentInputVal)) {
        inputType.value = currentInputVal;
    } else {
        inputType.value = 'Legal';
    }

    const currentNewVal = newReqType.value;
    newReqType.innerHTML = optsHtml;
    if (currentNewVal && allTypes.includes(currentNewVal)) {
        newReqType.value = currentNewVal;
    } else {
        newReqType.value = 'Legal';
    }
}

function generateNextId(typeStr, excludeItemId = null) {
    if (!typeStr) return '';
    const prefix = typeStr.charAt(0).toUpperCase();
    const existingNumbers = requirements
        .filter(r => r.Numer && r.Numer.startsWith(prefix) && r.Numer !== excludeItemId)
        .map(r => parseInt(r.Numer.substring(1), 10))
        .filter(n => !isNaN(n));

    existingNumbers.sort((a, b) => a - b);

    let nextNum = 1;
    for (const num of existingNumbers) {
        if (num === nextNum) {
            nextNum++;
        } else if (num > nextNum) {
            break;
        }
    }
    return `${prefix}${String(nextNum).padStart(3, '0')}`;
}

async function updateFileDisplay() {
    try {
        const res = await fetch('/api/files');
        const data = await res.json();
        activeFilePath = data.currentFile;
        // Display just the filename, not the full relative path
        const filename = activeFilePath.split('/').pop() || activeFilePath.split('\\').pop();
        currentFileDisplay.textContent = filename || 'Unknown File';
    } catch (e) {
        console.error(e);
    }
}

// File Manager Logic
async function openFileManager() {
    fileModal.classList.remove('hidden');
    fileList.innerHTML = '<li style="padding: 1rem; color: var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Loading...</li>';
    inputNewFilename.value = '';

    try {
        const res = await fetch('/api/files');
        const data = await res.json();

        fileList.innerHTML = '';
        if (data.files.length === 0) {
            fileList.innerHTML = '<li style="padding: 1rem; color: var(--text-muted);">No CSV files found.</li>';
        } else {
            data.files.forEach(f => {
                const li = document.createElement('li');
                li.className = `file-list-item ${f.relativePath === data.currentFile ? 'active' : ''}`;
                li.innerHTML = `<i class="fa-solid fa-file-csv"></i> <span>${f.relativePath}</span>`;

                li.addEventListener('click', () => loadSpecificFile(f.relativePath));
                fileList.appendChild(li);
            });
        }
    } catch (e) {
        fileList.innerHTML = '<li style="padding: 1rem; color: var(--accent-red);">Error loading files.</li>';
        console.error(e);
    }
}

function closeFileManager() {
    fileModal.classList.add('hidden');
}

async function loadSpecificFile(relPath) {
    try {
        const res = await fetch('/api/files/load', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ relPath })
        });

        if (!res.ok) throw new Error('Failed to load file');

        closeFileManager();
        showToast(`Loaded ${relPath.split('/').pop()}`);
        await loadData(); // Reload UI data
    } catch (e) {
        showToast('Error loading file', true);
        console.error(e);
    }
}

async function createNewFile() {
    let filename = inputNewFilename.value.trim();
    if (!filename) {
        inputNewFilename.focus();
        return;
    }

    if (!filename.endsWith('.csv')) {
        filename += '.csv';
    }

    try {
        const res = await fetch('/api/files/new', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filename })
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || 'Failed to create file');
        }

        closeFileManager();
        showToast(`Created ${filename}`);
        await loadData(); // Reload UI (will be empty)
    } catch (e) {
        showToast(e.message || 'Error creating file', true);
        console.error(e);
    }
}


// Tree Building Logic
function getChildrenForward(parentId) {
    return requirements
        .filter(req => req.Fulfills && req.Fulfills.trim() === parentId)
        .sort((a, b) => (a.Numer || '').localeCompare(b.Numer || ''));
}

function getChildrenReverse(parentId) {
    // In reverse mode, the "tree" goes from Elements (Leaves) -> Information -> Legal (Roots)
    // If we are looking at Element E001 (which fulfills I001), 
    // the "child" of E001 in this reverse tree is I001.
    // So if parentId = E001, we want to return I001.
    const currentItem = requirements.find(r => r.Numer === parentId);
    if (!currentItem || !currentItem.Fulfills || currentItem.Fulfills.trim() === 'NA') return [];

    // Split by comma in case there are multiple
    const fulfilledIds = currentItem.Fulfills.split(',').map(id => id.trim());
    return requirements
        .filter(req => fulfilledIds.includes(req.Numer))
        .sort((a, b) => (a.Numer || '').localeCompare(b.Numer || ''));
}

function buildForwardTree() {
    // Roots are items that Fulfill nothing or 'NA'
    return requirements
        .filter(req => !req.Fulfills || req.Fulfills.trim() === 'NA' || req.Fulfills.trim() === '')
        .sort((a, b) => (a.Numer || '').localeCompare(b.Numer || ''));
}

function buildReverseTree() {
    // In reverse, roots are the very bottom leaves of the normal tree.
    // These are items that NO ONE else fulfills.
    const allFulfilledIds = new Set();
    requirements.forEach(req => {
        if (req.Fulfills && req.Fulfills.trim() !== 'NA') {
            req.Fulfills.split(',').forEach(id => allFulfilledIds.add(id.trim()));
        }
    });

    return requirements
        .filter(req => !allFulfilledIds.has(req.Numer))
        .sort((a, b) => (a.Numer || '').localeCompare(b.Numer || ''));
}

// Rendering Logic
function createTreeNodeElement(nodeData, isRoot = false) {
    const wrapper = document.createElement('div');
    wrapper.className = isRoot ? '' : 'tree-node-wrapper';

    const nodeDiv = document.createElement('div');
    nodeDiv.className = `tree-node ${selectedNodeId === nodeData.Numer ? 'selected' : ''}`;
    nodeDiv.dataset.id = nodeData.Numer;

    // Icon based on type
    const lowerType = (nodeData.Type || '').toLowerCase();
    nodeDiv.classList.add(`node-type-${lowerType}`);
    // Root requirements (Legal) usually get the orange circle in CSS
    if (isRoot && currentDirection === 'forward') {
        nodeDiv.classList.add('node-type-root');
    }

    // Check for children
    const children = currentDirection === 'forward'
        ? getChildrenForward(nodeData.Numer)
        : getChildrenReverse(nodeData.Numer);

    const hasChildren = children.length > 0;

    const expander = document.createElement('div');
    expander.className = 'node-expander';
    if (hasChildren) {
        expander.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
    } else {
        expander.innerHTML = '<i class="fa-solid fa-minus" style="opacity: 0.3;"></i>';
    }

    const icon = document.createElement('div');
    icon.className = 'node-icon';
    if (lowerType === 'legal') {
        icon.innerHTML = '<i class="fa-solid fa-gavel"></i>';
    } else if (lowerType === 'technical') {
        icon.innerHTML = '<i class="fa-solid fa-gear"></i>';
    } else if (lowerType === 'functional') {
        icon.innerHTML = '<i class="fa-solid fa-f"></i>';
    } else if (lowerType === 'information') {
        icon.innerHTML = '<i class="fa-solid fa-info-circle"></i>';
    } else if (lowerType === 'operational') {
        icon.innerHTML = '<i class="fa-solid fa-helmet-safety"></i>';
    } else if (lowerType === 'security') {
        icon.innerHTML = '<i class="fa-solid fa-lock"></i>';
    } else {
        icon.innerHTML = '<i class="fa-solid fa-cube"></i>';
    }

    const idSpan = document.createElement('span');
    idSpan.className = 'node-id';
    idSpan.textContent = nodeData.Numer;

    const titleSpan = document.createElement('span');
    titleSpan.className = 'node-title';
    // Truncate long descriptions
    let desc = nodeData['Requirement/Element'] || '';
    if (desc.length > 30) desc = desc.substring(0, 30) + '...';
    titleSpan.textContent = desc;

    if (nodeData.Met === 'true' || nodeData.Met === true || nodeData.Met === 'Yes') {
        const checkSpan = document.createElement('span');
        checkSpan.innerHTML = ' <i class="fa-solid fa-check-circle" style="color: var(--accent-green); margin-left: 0.5rem;" title="Met"></i>';
        titleSpan.appendChild(checkSpan);
    }

    nodeDiv.appendChild(expander);
    nodeDiv.appendChild(icon);
    nodeDiv.appendChild(idSpan);
    nodeDiv.appendChild(titleSpan);

    wrapper.appendChild(nodeDiv);

    // Children Container
    if (hasChildren) {
        const childrenContainer = document.createElement('div');
        childrenContainer.className = 'children-container';
        // Auto-expand roots by default
        if (isRoot) {
            childrenContainer.classList.add('open');
            expander.classList.add('expanded');
        }

        expander.addEventListener('click', (e) => {
            e.stopPropagation();
            childrenContainer.classList.toggle('open');
            expander.classList.toggle('expanded');
        });

        // Recursively render children
        children.forEach(child => {
            childrenContainer.appendChild(createTreeNodeElement(child, false));
        });

        wrapper.appendChild(childrenContainer);
    }

    // Selection
    nodeDiv.addEventListener('click', (e) => {
        // Prevent toggle if clicking expander
        if (e.target.closest('.node-expander')) return;

        document.querySelectorAll('.tree-node').forEach(el => el.classList.remove('selected'));
        nodeDiv.classList.add('selected');
        selectedNodeId = nodeData.Numer;
        populateDetails(nodeData);
    });

    return wrapper;
}

function renderTree(skipPopulate = false) {
    treeContainer.innerHTML = '';
    const roots = currentDirection === 'forward' ? buildForwardTree() : buildReverseTree();

    if (roots.length === 0) {
        treeContainer.innerHTML = '<div style="padding: 1rem; color: #94a3b8; font-size: 0.9em; text-align: center;">No items found. Click + to add.</div>';
        return;
    }

    roots.forEach(root => {
        treeContainer.appendChild(createTreeNodeElement(root, true));
    });

    // Re-select if someone was selected
    if (selectedNodeId) {
        const item = requirements.find(r => r.Numer === selectedNodeId);
        if (item && !skipPopulate) populateDetails(item);
        else if (!item) clearDetails();

        // Ensure the selected item is visible by expanding its parents and scrolling
        setTimeout(() => {
            const selectedEl = treeContainer.querySelector('.tree-node.selected');
            if (selectedEl) {
                let parentContainer = selectedEl.closest('.children-container');
                while (parentContainer) {
                    parentContainer.classList.add('open');
                    const parentWrapper = parentContainer.parentElement;
                    if (parentWrapper) {
                        const parentNodeDiv = parentWrapper.querySelector('.tree-node');
                        if (parentNodeDiv) {
                            const expander = parentNodeDiv.querySelector('.node-expander');
                            if (expander) expander.classList.add('expanded');
                        }
                    }
                    parentContainer = parentWrapper.parentElement ? parentWrapper.parentElement.closest('.children-container') : null;
                }
                selectedEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        }, 50);
    } else {
        clearDetails();
    }
}

// Editor Logic
function populateDetails(nodeData) {
    emptyState.classList.add('hidden');
    detailsForm.classList.remove('hidden');
    detailsActions.classList.remove('hidden');

    inputNumber.value = nodeData.Numer || '';

    inputType.value = nodeData.Type || 'Other';
    if (inputType.value === 'Other') {
        inputCustomTypeGroup.classList.remove('hidden');
    } else {
        inputCustomTypeGroup.classList.add('hidden');
        inputCustomType.value = '';
    }

    inputDesc.value = nodeData['Requirement/Element'] || '';
    inputSource.value = nodeData.Source || '';

    // Populate Fulfills dropdown dynamically
    const allIds = requirements.map(r => r.Numer).filter(n => n && n !== nodeData.Numer);
    allIds.sort((a, b) => a.localeCompare(b));
    let fulfillsOptions = '<option value="NA">NA</option>';
    allIds.forEach(id => {
        fulfillsOptions += `<option value="${id}">${id}</option>`;
    });
    inputFulfills.innerHTML = fulfillsOptions;
    inputFulfills.value = nodeData.Fulfills || 'NA';

    inputMet.checked = (nodeData.Met === 'true' || nodeData.Met === true || nodeData.Met === 'Yes');

    // Disable editing ID to prevent linking breakage, unless we add smart ID updating.
    // For simplicity of prototype, let them edit but warn if they break links. 
    // We'll store the original ID on the form dataset so we can update links if needed.
    detailsForm.dataset.originalId = nodeData.Numer;
}

function clearDetails() {
    selectedNodeId = null;
    emptyState.classList.remove('hidden');
    detailsForm.classList.add('hidden');
    detailsActions.classList.add('hidden');
    detailsForm.reset();
    detailsForm.dataset.originalId = '';
}

// API Interactions
async function saveToServer() {
    try {
        // Ensure all items have a Met value
        const dataToSave = requirements.map(req => ({
            ...req,
            Met: req.Met === 'true' || req.Met === true || req.Met === 'Yes' ? 'true' : 'false'
        }));

        const response = await fetch('/api/requirements', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dataToSave)
        });

        if (!response.ok) throw new Error('Failed to save');
        showToast('Changes saved to CSV');
    } catch (error) {
        showToast('Error saving data', true);
        console.error(error);
    }
}

let autoSaveTimeout = null;
async function autoSaveTempToServer() {
    try {
        const dataToSave = requirements.map(req => ({
            ...req,
            Met: req.Met === 'true' || req.Met === true || req.Met === 'Yes' ? 'true' : 'false'
        }));

        const response = await fetch('/api/save-temp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dataToSave)
        });

        if (!response.ok) throw new Error('Failed to auto-save temp');
    } catch (error) {
        console.error('Auto-save error:', error);
    }
}

function showToast(message, isError = false) {
    toastMsg.textContent = message;
    if (isError) {
        toast.style.background = 'var(--accent-red)';
    } else {
        toast.style.background = 'var(--accent-green)';
    }

    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Real-time Editing & Auto-save
detailsForm.addEventListener('input', handleFormEdit);
detailsForm.addEventListener('change', handleFormEdit);

function handleFormEdit(e) {
    if (!selectedNodeId) return;

    // We don't want to auto-save if they are just opening the type dropdown
    // but haven't changed anything yet. `input` fires on text areas/inputs,
    // `change` fires on selects/checkboxes. Let's process the edit:
    // Avoid double triggering during form blur/save states on type selection without inputs.
    if ((e.target === inputType || e.target === inputCustomType) && inputType.value === 'Other' && !inputCustomType.value) { return; }

    const index = requirements.findIndex(r => r.Numer === selectedNodeId);
    if (index === -1) return;

    const originalData = requirements[index];

    let finalType = inputType.value;
    if (finalType === 'Other') {
        finalType = inputCustomType.value.trim();
    }

    let newId = inputNumber.value.trim();

    if ((e.target === inputType || e.target === inputCustomType) && finalType) {
        if (originalData.Type !== finalType) {
            newId = generateNextId(finalType, selectedNodeId);
            inputNumber.value = newId;
        }
    }

    const updatedData = {
        Numer: newId || originalData.Numer, // fallback if empty mid-type
        Type: finalType || originalData.Type, // fallback if empty mid-type
        "Requirement/Element": inputDesc.value,
        Source: inputSource.value,
        Fulfills: inputFulfills.value || 'NA',
        Met: inputMet.checked ? 'true' : 'false'
    };

    // Handle cascading ID updates for children if the ID changes
    if (newId && originalData.Numer !== newId) {
        requirements.forEach(req => {
            if (req.Fulfills && req.Fulfills.includes(originalData.Numer)) {
                req.Fulfills = req.Fulfills.split(',').map(id => id.trim() === originalData.Numer ? newId : id.trim()).join(', ');
            }
        });
    }

    requirements[index] = updatedData;

    // Update the ID tracker for the UI selection
    if (newId && newId !== selectedNodeId) {
        selectedNodeId = newId;
    }

    // Debounce the temp save
    clearTimeout(autoSaveTimeout);
    autoSaveTimeout = setTimeout(() => {
        autoSaveTempToServer();
    }, 500);

    // Re-render tree without resetting focus
    renderTree(true);
}

// Event Listeners
btnFileManager.addEventListener('click', openFileManager);
btnCloseModal.addEventListener('click', closeFileManager);
fileModal.addEventListener('click', (e) => {
    // Close if clicking outside the modal content
    if (e.target === fileModal) {
        closeFileManager();
    }
});
btnCreateFile.addEventListener('click', createNewFile);
inputNewFilename.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') createNewFile();
});

btnForward.addEventListener('click', () => {
    currentDirection = 'forward';
    btnForward.classList.add('active');
    btnReverse.classList.remove('active');
    renderTree();
});

btnReverse.addEventListener('click', () => {
    currentDirection = 'reverse';
    btnReverse.classList.add('active');
    btnForward.classList.remove('active');
    renderTree();
});

btnSave.addEventListener('click', async () => {
    if (!detailsForm.checkValidity()) {
        detailsForm.reportValidity();
        return;
    }

    // Since our input and change event listeners already update the `requirements` array
    // in real-time (including cascading ID changes), we just need to hit the main API 
    // to persist it and clear the tmp file.

    const newId = inputNumber.value.trim();
    if (newId) {
        selectedNodeId = newId; // Keep selection
    }

    updateTypeOptions(); // Re-evaluate in case new type was created
    renderTree(false); // Do a full re-render on explicit save to normalize everything
    await saveToServer();
});

btnDelete.addEventListener('click', () => {
    if (!selectedNodeId) return;
    deleteItemId.textContent = selectedNodeId;
    deleteModal.classList.remove('hidden');
});

const closeDeleteModal = () => {
    deleteModal.classList.add('hidden');
};

btnCloseDelete.addEventListener('click', closeDeleteModal);
btnCancelDelete.addEventListener('click', closeDeleteModal);

deleteModal.addEventListener('click', (e) => {
    if (e.target === deleteModal) {
        closeDeleteModal();
    }
});

btnConfirmDelete.addEventListener('click', async () => {
    if (!selectedNodeId) return;

    // Filter out the deleted requirement
    requirements = requirements.filter(r => r.Numer !== selectedNodeId);

    // Update children to be orphans (making them roots) so they don't disappear invisibly
    requirements.forEach(req => {
        if (req.Fulfills && req.Fulfills.includes(selectedNodeId)) {
            const fulfillsArr = req.Fulfills.split(',').map(id => id.trim());
            const filteredArr = fulfillsArr.filter(id => id !== selectedNodeId);
            req.Fulfills = filteredArr.length > 0 ? filteredArr.join(', ') : 'NA';
        }
    });

    clearDetails();
    renderTree();
    closeDeleteModal();
    await saveToServer();
});

btnAddGlobal.addEventListener('click', () => {
    newReqType.value = 'Legal';
    newReqCustomTypeGroup.classList.add('hidden');
    newReqCustomType.value = '';
    newReqModal.classList.remove('hidden');
});

const closeNewReqModal = () => {
    newReqModal.classList.add('hidden');
};

btnCloseNewReq.addEventListener('click', closeNewReqModal);
btnCancelNewReq.addEventListener('click', closeNewReqModal);
newReqModal.addEventListener('click', (e) => {
    if (e.target === newReqModal) closeNewReqModal();
});

newReqType.addEventListener('change', () => {
    if (newReqType.value === 'Other') {
        newReqCustomTypeGroup.classList.remove('hidden');
    } else {
        newReqCustomTypeGroup.classList.add('hidden');
    }
});

inputType.addEventListener('change', () => {
    if (inputType.value === 'Other') {
        inputCustomTypeGroup.classList.remove('hidden');
        inputCustomType.focus();
    } else {
        inputCustomTypeGroup.classList.add('hidden');
    }
});

btnCreateNewReq.addEventListener('click', async () => {
    let type = newReqType.value;
    if (type === 'Other') {
        type = newReqCustomType.value.trim();
        if (!type) {
            alert('Please specify a custom type');
            newReqCustomType.focus();
            return;
        }
    }

    const newId = generateNextId(type);

    const newItem = {
        Numer: newId,
        Type: type,
        "Requirement/Element": 'New Item Description',
        Source: '',
        Fulfills: currentDirection === 'forward' && selectedNodeId ? selectedNodeId : 'NA',
        Met: 'false'
    };

    requirements.push(newItem);
    selectedNodeId = newId;
    updateTypeOptions();
    renderTree();
    populateDetails(newItem);

    closeNewReqModal();
    await saveToServer();

    setTimeout(() => {
        inputDesc.focus();
        inputDesc.select();
    }, 100);
});

// Init
loadData();
