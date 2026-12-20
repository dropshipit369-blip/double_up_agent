import React, { useState } from 'react';
import { PROMPTS_DATA } from '../data/promptsData';
import { Copy, Check, Search } from 'lucide-react';

export const PromptsVault: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const categories = [
    'All',
    'Business Strategy',
    'Marketing Copy',
    'Content Creation',
    'Product Development',
    'Operations',
  ];

  const filteredPrompts = PROMPTS_DATA.filter((item) => {
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.prompt.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const copyPrompt = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Masthead */}
      <div className="pb-4 border-b border-[#353F54] flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9AA5B8]">
            RESELLER &amp; OPERATOR TEMPLATES · 50 SCRIPTS
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#F3F5F8] font-display tracking-tight mt-1">
            Reseller Prompts &amp; Listing Templates
          </h2>
          <p className="text-xs text-[#9AA5B8] mt-1">
            Copy-paste operator prompts with [bracket] variables for supplier negotiation, listing optimization, and fast turnover.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#7C879B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filter 50 prompts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#141821] border border-[#232936] focus:border-[#353F54] rounded-[6px] pl-9 pr-3 py-2 text-xs text-[#F3F5F8] placeholder:text-[#7C879B] focus:outline-none"
          />
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#232936] pb-3 text-xs">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-[5px] font-mono text-[11px] border cursor-pointer transition-colors ${
              selectedCategory === cat
                ? 'bg-[#B8F25A] text-[#0A0C10] border-[#353F54] font-semibold'
                : 'bg-[#141821] text-[#9AA5B8] border-[#232936] hover:text-[#F3F5F8] hover:bg-[#0F1218]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Prompts Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredPrompts.map((item) => (
          <div
            key={item.id}
            className="manifest-sheet p-4 flex flex-col justify-between space-y-3"
          >
            <div>
              <div className="flex items-center justify-between text-[11px] font-mono text-[#7C879B] mb-1.5">
                <span className="text-[#B8F25A] font-bold">#{String(item.number).padStart(2, '0')}</span>
                <span>{item.category}</span>
              </div>
              <h3 className="text-sm font-bold text-[#F3F5F8] mb-2">{item.title}</h3>
              <p className="text-xs text-[#F3F5F8] font-mono bg-[#0F1218] p-3 rounded-[5px] border border-[#232936] leading-relaxed whitespace-pre-wrap">
                {item.prompt}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#232936] text-xs">
              <span className="text-[11px] font-mono text-[#7C879B]">
                Replace [brackets] before use
              </span>
              <button
                type="button"
                onClick={() => copyPrompt(item.id, item.prompt)}
                className="manifest-btn-secondary px-3 py-1.5 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === item.id ? (
                  <Check className="w-3.5 h-3.5 text-[#B8F25A]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
