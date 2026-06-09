const fs = require('fs');
const p = 'C:/Users/vanib/Projects/CareerPanda/frontend/src/pages/admin/master-data/MasterDataPage.tsx';
let c = fs.readFileSync(p, 'utf8');

const badPart = `        </div>
              )}
            </button>
          </nav>
        </div>
      </div>`;

const goodTabs = `        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="-mb-px flex space-x-8" aria-label="Tabs">
            <button
              onClick={() => setActiveTab('active')}
              className={\`\${
                activeTab === 'active'
                  ? 'border-[#059669] text-[#059669]'
                  : 'border-transparent text-gray-700 hover:text-gray-900 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-bold text-sm\`}
            >
              Active Records
            </button>
            <button
              onClick={() => setActiveTab('pending')}
              className={\`\${
                activeTab === 'pending'
                  ? 'border-[#059669] text-[#059669]'
                  : 'border-transparent text-gray-700 hover:text-gray-900 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-bold text-sm flex items-center\`}
            >
              Pending Approvals
              {pendingSuggestions.length > 0 && (
                <span className="ml-2 bg-amber-100 text-amber-600 py-0.5 px-2.5 rounded-full text-xs">
                  {pendingSuggestions.length}
                </span>
              )}
            </button>
          </nav>
        </div>
      </div>`;

if (c.includes(badPart)) {
    c = c.replace(badPart, goodTabs);
    fs.writeFileSync(p, c);
    console.log('Fixed tabs successfully!');
} else {
    console.log('Could not find badPart. Trying fallback...');
    // Fallback: replace everything between Add New button's `</div>\n          </div>\n        </div>` and `{/* Content */}`
    const startStr = '              </button>\r\n            </div>\r\n          </div>\r\n        </div>';
    const startStr2 = '              </button>\n            </div>\n          </div>\n        </div>';
    
    const endStr = '{/* Content */}';
    
    const idx1 = c.indexOf(startStr) !== -1 ? c.indexOf(startStr) + startStr.length : (c.indexOf(startStr2) !== -1 ? c.indexOf(startStr2) + startStr2.length : -1);
    const idx2 = c.indexOf(endStr);
    
    if (idx1 !== -1 && idx2 !== -1) {
        const before = c.substring(0, idx1);
        const after = c.substring(idx2);
        
        const finalTabs = `\n\n      {/* Tabs */}\n      <div className="bg-white border-b border-gray-200">\n        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">\n          <nav className="-mb-px flex space-x-8" aria-label="Tabs">\n            <button\n              onClick={() => setActiveTab('active')}\n              className={\`\${\n                activeTab === 'active'\n                  ? 'border-[#059669] text-[#059669]'\n                  : 'border-transparent text-gray-700 hover:text-gray-900 hover:border-gray-300'\n              } whitespace-nowrap py-4 px-1 border-b-2 font-bold text-sm\`}\n            >\n              Active Records\n            </button>\n            <button\n              onClick={() => setActiveTab('pending')}\n              className={\`\${\n                activeTab === 'pending'\n                  ? 'border-[#059669] text-[#059669]'\n                  : 'border-transparent text-gray-700 hover:text-gray-900 hover:border-gray-300'\n              } whitespace-nowrap py-4 px-1 border-b-2 font-bold text-sm flex items-center\`}\n            >\n              Pending Approvals\n              {pendingSuggestions.length > 0 && (\n                <span className="ml-2 bg-amber-100 text-amber-600 py-0.5 px-2.5 rounded-full text-xs">\n                  {pendingSuggestions.length}\n                </span>\n              )}\n            </button>\n          </nav>\n        </div>\n      </div>\n\n      `;
        fs.writeFileSync(p, before + finalTabs + after);
        console.log('Fixed using fallback');
    } else {
        console.log('Fallback failed too.');
    }
}
