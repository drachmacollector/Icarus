import { useEffect, useMemo, useState, type SyntheticEvent } from "react";
import axios from "axios";

const SPACE_NEWS_API = "https://api.spaceflightnewsapi.net/v4/articles/";
const NASA_RSS =
  "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent("https://www.nasa.gov/feed/");

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1543722530-d2c3201371e7?q=80&w=1174&auto=format&fit=crop";

const SPACE_WEATHER_RE =
  /solar|sun\b|flare|\bcme\b|coronal|geomagnetic|magnetosphere|aurora|space weather|sunspot|heliophysics|solar wind|parker|proba-3|soho/i;

interface Article {
  id: number;
  title: string;
  summary?: string;
  image_url?: string;
  url: string;
  news_site?: string;
  published_at: string;
}
interface FeedItem {
  title: string;
  link: string;
  pubDate: string;
}

const dateLabel = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString();
};

const News = () => {
  const [articles, setArticles] = useState<Article[]>([]);
  const [nasaNews, setNasaNews] = useState<FeedItem[]>([]);
  const [esaNews, setEsaNews] = useState<Article[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [weatherOnly, setWeatherOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const articlesPerPage = 8;
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      // One broken feed must not take the whole page down.
      const [space, nasa, esa] = await Promise.allSettled([
        axios.get(SPACE_NEWS_API, { params: { limit: 50 }, timeout: 20000 }),
        axios.get(NASA_RSS, { timeout: 20000 }),
        axios.get(SPACE_NEWS_API, { params: { limit: 5, news_site: "ESA" }, timeout: 20000 }),
      ]);
      if (!active) return;

      const bad: string[] = [];
      if (space.status === "fulfilled") setArticles(space.value.data?.results ?? []);
      else bad.push("Space News");
      if (nasa.status === "fulfilled" && nasa.value.data?.status === "ok") setNasaNews(nasa.value.data.items ?? []);
      else bad.push("NASA");
      if (esa.status === "fulfilled") setEsaNews(esa.value.data?.results ?? []);
      else bad.push("ESA");
      setFailed(bad);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const filteredArticles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return articles.filter((a) => {
      const text = `${a.title} ${a.summary ?? ""}`;
      if (weatherOnly && !SPACE_WEATHER_RE.test(text)) return false;
      return !q || text.toLowerCase().includes(q);
    });
  }, [articles, searchTerm, weatherOnly]);

  // Back to page 1 whenever the filter changes.
  useEffect(() => setCurrentPage(1), [searchTerm, weatherOnly]);

  const indexOfLast = currentPage * articlesPerPage;
  const indexOfFirst = indexOfLast - articlesPerPage;
  const currentArticles = filteredArticles.slice(indexOfFirst, indexOfLast);
  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / articlesPerPage));

  // Handle image loading errors
  const handleImageError = (e: SyntheticEvent<HTMLImageElement>) => {
    if (e.currentTarget.src !== FALLBACK_IMG) e.currentTarget.src = FALLBACK_IMG;
  };

  return (
    <div className="news-container-news">
      <div className="news-header">
        <div className="header-content">
          <h1>🪐 Cosmic Chronicle</h1>
          <p>Latest discoveries, missions, and breakthroughs in space exploration</p>
        </div>
        <div className="search-section">
          <div className="search-container-news">
            <input
              type="text"
              placeholder="Search space news..."
              className="search-input"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search space news"
            />
            <span className="search-icon">🔍</span>
          </div>
          <div className="source-badges">
            <button
              className={`badge ${weatherOnly ? "nasa" : ""}`}
              onClick={() => setWeatherOnly((v) => !v)}
              aria-pressed={weatherOnly}
              style={{ cursor: "pointer" }}
            >
              ☀️ Space weather only
            </button>
            <div className="badge nasa">NASA</div>
            <div className="badge esa">ESA</div>
            <div className="badge space-api">Space API</div>
          </div>
        </div>
      </div>

      {failed.length > 0 && !loading && (
        <p style={{ textAlign: "center", color: "#ff9f6b" }}>Couldn't load: {failed.join(", ")}.</p>
      )}

      {loading ? (
        <div className="loading-container-news">
          <div className="loading-spinner"></div>
          <p>Loading cosmic headlines...</p>
        </div>
      ) : (
        <>
          {currentArticles.length === 0 && (
            <p style={{ textAlign: "center", opacity: 0.7 }}>No articles match your filters.</p>
          )}
          <div className="news-grid">
            {currentArticles.map((article) => (
              <div key={article.id} className="news-card">
                <div className="card-image">
                  <img
                    src={article.image_url || FALLBACK_IMG}
                    alt={article.title}
                    onError={handleImageError}
                  />
                </div>
                <div className="card-content">
                  <div className="card-header">
                    <span className="source-tag">{article.news_site ?? "Space News API"}</span>
                    <span className="date">{dateLabel(article.published_at)}</span>
                  </div>
                  <h2>{article.title}</h2>
                  <p>{(article.summary ?? "").length > 150 ? `${article.summary!.slice(0, 150)}…` : article.summary}</p>
                  <div className="card-footer">
                    <a href={article.url} target="_blank" rel="noopener noreferrer" className="read-more">
                      Explore Article
                      <span className="arrow">→</span>
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pagination">
            <button 
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="prev-next"
            >
              ← Previous
            </button>
            
            <div className="page-numbers">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }
                
                return (
                  <button
                    key={i}
                    onClick={() => setCurrentPage(pageNum)}
                    className={currentPage === pageNum ? "active" : ""}
                  >
                    {pageNum}
                  </button>
                );
              })}
              {totalPages > 5 && currentPage < totalPages - 2 && (
                <span className="ellipsis">...</span>
              )}
              {totalPages > 5 && currentPage < totalPages - 1 && (
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  className={currentPage === totalPages ? "active" : ""}
                >
                  {totalPages}
                </button>
              )}
            </div>
            
            <button 
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="prev-next"
            >
              Next →
            </button>
          </div>

          <div className="agency-feeds">
            <div className="rss-section nasa">
              <div className="section-header">
                <div className="agency-icon">🚀</div>
                <h2>NASA Breaking News</h2>
              </div>
              <div className="rss-list">
                {nasaNews.slice(0, 5).map((item, i) => (
                  <a 
                    key={i} 
                    href={item.link} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="rss-item"
                  >
                    <span className="rss-title">{item.title}</span>
                    <span className="rss-date">{dateLabel(item.pubDate)}</span>
                  </a>
                ))}
              </div>
            </div>

            <div className="rss-section esa">
              <div className="section-header">
                <div className="agency-icon">🛰</div>
                <h2>ESA Latest Updates</h2>
              </div>
              <div className="rss-list">
                {esaNews.slice(0, 5).map((item) => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rss-item"
                  >
                    <span className="rss-title">{item.title}</span>
                    <span className="rss-date">{dateLabel(item.published_at)}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      <div className="space-background"></div>
    </div>
  );
};

export default News;