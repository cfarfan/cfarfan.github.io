import React, { useState } from 'react';
import { BLOG_POSTS } from '../lib/constants';
import ReactMarkdown from 'react-markdown';
import { BlogPost } from '../types';

export const Blog: React.FC = () => {
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);

  if (selectedPost) {
    return (
      <div className="w-full">
        <section className="land-hero grain">
          <div className="land-wrap py-12 md:py-16">
            <button
              type="button"
              onClick={() => setSelectedPost(null)}
              className="lbtn sm mb-8"
            >
              ← Back to journal
            </button>
            <div className="mb-4">
              <span className="land-kicker !mb-0">
                <b />
                <span>{selectedPost.date} · {selectedPost.readTime}</span>
              </span>
            </div>
            <h1 className="land-h1 !mb-4">{selectedPost.title}</h1>
            <p className="font-mono text-xs font-bold uppercase tracking-widest opacity-80">
              By {selectedPost.author}
            </p>
          </div>
        </section>

        <section className="land-dark">
          <div className="land-wrap max-w-4xl">
            <article
              className="p-8 md:p-12 rounded-[20px] border-[3px] prose prose-lg max-w-none
                prose-headings:font-black prose-headings:uppercase prose-headings:tracking-tight
                prose-p:leading-relaxed"
              style={{
                background: '#fffaf0',
                color: '#141414',
                borderColor: '#141414',
                boxShadow: '9px 10px 0 var(--hero)',
              }}
            >
              <ReactMarkdown>{selectedPost.content}</ReactMarkdown>
            </article>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="w-full">
      <section className="land-hero grain">
        <div className="land-wrap py-14 md:py-20">
          <span className="land-kicker">
            <b />
            <span>{BLOG_POSTS.length} entries</span>
          </span>
          <h1 className="land-h1">Journal</h1>
          <p className="land-lede !mb-0">
            Logs, thoughts, and technical notes on building fast, client-side web utilities.
          </p>
        </div>
      </section>

      <section className="land-dark">
        <div className="land-wrap">
          <div className="util-grid">
            {BLOG_POSTS.map((post, idx) => (
              <div
                key={post.id}
                onClick={() => setSelectedPost(post)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelectedPost(post); }}
                className={`util-card c-${idx % 5} cursor-pointer`}
              >
                <div className="util-card-top">
                  <span className="util-badge">{post.date}</span>
                  <span className="util-tag">{post.readTime}</span>
                </div>
                <h3>{post.title}</h3>
                <p>{post.excerpt}</p>
                <span className="lbtn sm mt-auto">Read entry →</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
