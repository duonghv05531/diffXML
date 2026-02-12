const fs = require('fs');

// Helper to parse XML manually to extract OriginProcedure by pName
function parseProcedures(filePath) {
    if (!fs.existsSync(filePath)) return {};
    const content = fs.readFileSync(filePath, 'utf8');
    const procedures = {};
    const regex = /<OriginProcedure pName="([^"]+)"[\s\S]*?<\/OriginProcedure>/g;
    let match;

    while ((match = regex.exec(content)) !== null) {
        const pName = match[1];
        const fullTag = match[0];
        procedures[pName] = fullTag;
    }
    return procedures;
}

// Simple diff implementation
function computeDiff(oldText, newText) {
    const oldLines = oldText ? oldText.split(/\r?\n/) : [];
    const newLines = newText ? newText.split(/\r?\n/) : [];

    // LCS Matrix
    const matrix = [];
    for (let i = 0; i <= oldLines.length; i++) {
        matrix[i] = new Array(newLines.length + 1).fill(0);
    }

    for (let i = 1; i <= oldLines.length; i++) {
        for (let j = 1; j <= newLines.length; j++) {
            if (oldLines[i - 1] === newLines[j - 1]) {
                matrix[i][j] = matrix[i - 1][j - 1] + 1;
            } else {
                matrix[i][j] = Math.max(matrix[i - 1][j], matrix[i][j - 1]);
            }
        }
    }

    // Backtrack to find diff
    let i = oldLines.length;
    let j = newLines.length;
    const diffs = [];

    while (i > 0 || j > 0) {
        if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
            diffs.unshift({ type: 'same', content: oldLines[i - 1] });
            i--;
            j--;
        } else if (j > 0 && (i === 0 || matrix[i][j - 1] >= matrix[i - 1][j])) {
            diffs.unshift({ type: 'added', content: newLines[j - 1] }); // In New
            j--;
        } else {
            diffs.unshift({ type: 'removed', content: oldLines[i - 1] }); // In Old
            i--;
        }
    }

    return diffs;
}

function escapeHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

let inUseList = [];
try {
    inUseList = require('./inuse.js');
} catch (e) {
    console.warn("Warning: inuse.js not found or invalid.");
}

const newProcedures = parseProcedures('./new.xml');
const oldProcedures = parseProcedures('./old.xml');
const allNames = new Set([...Object.keys(newProcedures), ...Object.keys(oldProcedures)]);

let htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 20px; line-height: 1.5; background-color: #f9f9f9; }
        h1 { color: #333; }
        .procedure-card { background: white; margin-bottom: 10px; border: 1px solid #ddd; border-radius: 6px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
        .row { padding: 12px 15px; display: flex; align-items: center; cursor: pointer; background: #fff; }
        .row:hover { background: #f0f0f0; }
        .name { flex: 1; font-weight: 500; font-size: 1.05em; }
        .badges { display: flex; gap: 8px; }
        .badge { padding: 4px 10px; border-radius: 20px; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
        .changed { background-color: #fee2e2; color: #991b1b; }
        .inuse { background-color: #dcfce7; color: #166534; }
        .new { background-color: #dbeafe; color: #1e40af; }
        .deleted { background-color: #f3f4f6; color: #374151; }
        
        details summary { list-style: none; }
        details summary::-webkit-details-marker { display: none; }
        
        /* Split view layout */
        .content-container { 
            display: flex; 
            border-top: 1px solid #eee; 
            background: #fafafa; 
            font-family: "SF Mono", Monaco, Consolas, "Liberation Mono", "Courier New", monospace; 
            font-size: 12px;
        }
        
        .split-col {
            flex: 1;
            min-width: 0;
            overflow: auto; /* Both x and y */
            max-height: 500px; /* Limit height for vertical scroll */
            border-right: 1px solid #ddd;
        }
        .split-col:last-child {
            border-right: none;
        }

        .col-header {
            padding: 8px 10px;
            background: #f1f5f9;
            font-weight: bold;
            color: #555;
            text-align: center;
            border-bottom: 1px solid #ddd;
            position: sticky;
            top: 0;
            white-space: nowrap;
            z-index: 10; /* Ensure header stays on top */
        }
        
        .line { 
            padding: 0 10px; 
            white-space: pre; 
            min-height: 20px; 
            line-height: 20px; 
            border-bottom: 1px solid #f0f0f0; 
        }
        
        .bg-added { background-color: #e6ffec; color: #24292e; } 
        .bg-removed { background-color: #ffebe9; color: #24292e; } 
        .bg-empty { background-color: #f6f8fa; }
        .diff-same { color: #57606a; }
    </style>
</head>
<body>
<h1>Procedure Comparison Report</h1>
<div style="margin-bottom: 20px; color: #666;">
    Total Procedures: ${allNames.size}
</div>
`;

// ... (rest of the logic) ...

// We need to inject the script at the end of the HTML generation.
// This replace tool call covers up to the body start. We will update the CSS first.
// The script injection needs to be done at the very end.
// Be careful with the tool usage; we can only replace a contiguous block.
// I will split this into 2 edits. 
// Edit 1: Update CSS. (This call)
// Edit 2: Add Script at the end.


const sortedNames = Array.from(allNames).sort();

sortedNames.forEach(name => {
    const newVal = newProcedures[name];
    const oldVal = oldProcedures[name];
    const isInUse = inUseList.includes(name);
    
    // Normalize content for comparison to ignore line-ending differences
    const normalize = (str) => (str || '').replace(/\r\n/g, '\n');
    
    let status = 'same';
    if (!oldVal && newVal) status = 'new';
    else if (oldVal && !newVal) status = 'deleted';
    else if (normalize(oldVal) !== normalize(newVal)) status = 'changed';

    if (status === 'same') {
        htmlContent += `<div class="procedure-card">
            <div class="row" style="cursor: default;">
                <span class="name">${escapeHtml(name)}</span>
                <div class="badges">`;
        if (isInUse) htmlContent += `<span class="badge inuse">In Use</span>`;
        htmlContent += `</div>
            </div>
        </div>\n`;
        return; // Continue to next iteration
    }

    htmlContent += `<div class="procedure-card">
        <details>
            <summary class="row">
                <span class="name">${escapeHtml(name)}</span>
                <div class="badges">`;
    
    if (status === 'changed') htmlContent += `<span class="badge changed">Changed</span>`;
    if (status === 'new') htmlContent += `<span class="badge new">New</span>`;
    if (status === 'deleted') htmlContent += `<span class="badge deleted">Deleted</span>`;
    if (isInUse) htmlContent += `<span class="badge inuse">In Use</span>`;
    
    htmlContent += `</div>
            </summary>
            <div class="content-container">`;

    // To implement separate columns with independent scroll, we need to separate the loop outputs
    let leftHtml = '';
    let rightHtml = '';
    
    if (status === 'new') {
         const lines = (newVal || '').split(/\r?\n/);
         lines.forEach(line => {
             leftHtml += `<div class="line bg-added">${escapeHtml(line)}</div>`;
             rightHtml += `<div class="line bg-empty"></div>`;
         });
    } else if (status === 'deleted') {
         const lines = (oldVal || '').split(/\r?\n/);
         lines.forEach(line => {
             leftHtml += `<div class="line bg-empty"></div>`;
             rightHtml += `<div class="line bg-removed">${escapeHtml(line)}</div>`;
         });
    } else {
        // Changed
        const diffs = computeDiff(oldVal || '', newVal || '');
        diffs.forEach(part => {
            const leftContent = part.type === 'removed' ? '' : part.content;
            const rightContent = part.type === 'added' ? '' : part.content;
            
            let leftClass = 'line'; 
            let rightClass = 'line';
            
            // Coloring
            if (part.type === 'added') leftClass += ' bg-added';
            if (part.type === 'removed') rightClass += ' bg-removed';
            
            if (part.type === 'removed') leftClass += ' bg-empty';
            if (part.type === 'added') rightClass += ' bg-empty';
            if (part.type === 'same') { leftClass += ' diff-same'; rightClass += ' diff-same'; }

            leftHtml += `<div class="${leftClass}">${escapeHtml(leftContent)}</div>`;
            rightHtml += `<div class="${rightClass}">${escapeHtml(rightContent)}</div>`;
        });
    }
    
    htmlContent += `
        <div class="split-col">
            <div class="col-header">New / Current (Left)</div>
            ${leftHtml}
        </div>
        <div class="split-col">
            <div class="col-header">Old (Right)</div>
            ${rightHtml}
        </div>
    </div>
        </details>
    </div>\n`;
});

htmlContent += `
<script>
    // Synchronize scrolling
    document.addEventListener('DOMContentLoaded', () => {
        const containers = document.querySelectorAll('.content-container');
        
        containers.forEach(container => {
            const cols = container.querySelectorAll('.split-col');
            if (cols.length !== 2) return;
            
            const [col1, col2] = cols;
            let isSyncingLeft = false;
            let isSyncingRight = false;

            col1.addEventListener('scroll', function() {
                if (!isSyncingLeft) {
                    isSyncingRight = true;
                    col2.scrollTop = this.scrollTop;
                    col2.scrollLeft = this.scrollLeft;
                }
                isSyncingLeft = false;
            });

            col2.addEventListener('scroll', function() {
                if (!isSyncingRight) {
                    isSyncingLeft = true;
                    col1.scrollTop = this.scrollTop;
                    col1.scrollLeft = this.scrollLeft;
                }
                isSyncingRight = false;
            });
        });
    });
</script>
</body></html>`;

fs.writeFileSync('report.html', htmlContent);
console.log('Report generated: report.html');
