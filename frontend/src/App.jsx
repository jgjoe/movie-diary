import { useState, useEffect } from 'react';
import { Search, Film, X, Loader2, Star, BookOpen, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// --- Components ---

const MovieCard = ({ movie, onClick, index }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: index * 0.1 }}
    whileHover={{ scale: 1.05 }}
    className="relative group cursor-pointer rounded-xl overflow-hidden shadow-lg bg-slate-800/50 border border-slate-700"
    onClick={() => onClick(movie.id)}
  >
    <div className="aspect-[2/3] w-full relative overflow-hidden">
      <img
        src={movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : 'https://via.placeholder.com/500x750?text=No+Image'}
        alt={movie.title}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
        loading="lazy"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
        <span className="text-white text-sm font-medium">상세보기</span>
      </div>
    </div>
    <div className="p-4">
      <h3 className="text-lg font-bold truncate text-white">{movie.title}</h3>
      <div className="flex items-center gap-1 text-yellow-400 mt-1">
        <Star size={14} fill="currentColor" />
        <span className="text-sm">{movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A'}</span>
      </div>
    </div>
  </motion.div>
);

const Modal = ({ movie, onClose }) => {
  if (!movie) return null;
  const korea = movie['watch/providers']?.results?.KR;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-slate-900 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto border border-slate-700 shadow-2xl relative flex flex-col md:flex-row"
        onClick={e => e.stopPropagation()}
      >
        <button aria-label="닫기" onClick={onClose} className="absolute top-4 right-4 z-10 p-2 bg-black/50 rounded-full hover:bg-slate-700 transition">
          <X size={20} />
        </button>

        <div className="w-full md:w-1/2 h-44 md:h-auto shrink-0">
          <img
            src={movie.poster_path ? `https://image.tmdb.org/t/p/original${movie.poster_path}` : ''}
            alt={movie.title}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="p-6 md:p-8 md:pr-16 flex flex-col gap-4 shrink-0 w-full md:w-1/2">
          <div>
            <h2 className="text-3xl font-bold mb-2">{movie.title}</h2>
            <p className="text-slate-400 italic">{movie.tagline}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {movie.genres?.map(g => (
              <span key={g.id} className="px-3 py-1 text-xs rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {g.name}
              </span>
            ))}
          </div>

          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50">
            <h4 className="text-sm font-semibold mb-2 text-slate-300">줄거리</h4>
            <p className="text-sm leading-relaxed text-slate-400">
              {movie.overview || "줄거리 정보가 없습니다."}
            </p>
          </div>

          <section className="mt-auto space-y-3">
            <h3 className="font-semibold">국내 구독형 OTT</h3>
            <div className="flex gap-2 flex-wrap">
              {korea?.flatrate?.length ? korea.flatrate.map(provider => (
                <img key={provider.provider_id} src={`https://image.tmdb.org/t/p/original${provider.logo_path}`}
                  alt={provider.provider_name} title={provider.provider_name} className="w-10 h-10 rounded-lg" />
              )) : <p className="text-sm text-slate-400">등록된 구독 정보가 없습니다.</p>}
            </div>
            <p className="text-sm text-slate-300">
              시청 정보 제공 · {korea?.link ? (
                <a href={korea.link} target="_blank" rel="noopener noreferrer" className="text-indigo-300 underline underline-offset-4">
                  JustWatch에서 시청 옵션 확인
                </a>
              ) : 'JustWatch'}
            </p>
          </section>
        </div>
      </motion.div>
    </div>
  );
};

// --- Main App ---

const API_BASE_URL = "https://movie-backend-866560009438.asia-northeast3.run.app";

function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedMovie, setSelectedMovie] = useState(null);

  // 로컬 스토리지에서 기록 불러오기
  const [history, setHistory] = useState(() => {
    const saved = localStorage.getItem('movie_diary_history');
    return saved ? JSON.parse(saved) : [];
  });

  // 기록이 변경될 때마다 저장
  useEffect(() => {
    localStorage.setItem('movie_diary_history', JSON.stringify(history));
  }, [history]);

  const deleteHistoryItem = (id, e) => {
    e.stopPropagation();
    if(window.confirm('정말 삭제하시겠습니까?')) {
        setHistory(prev => prev.filter(item => item.id !== id));
    }
  };

  const handleSearch = async (e) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/search-movies?query=${encodeURIComponent(query)}`);
      const data = await res.json();
      setResult({ movies: data.results });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const openDetail = async (id) => {
    try {
        const res = await fetch(`${API_BASE_URL}/api/movie-details/${id}`);
        const data = await res.json();
        setSelectedMovie(data);
    } catch (e) {
        console.error(e);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 selection:bg-indigo-500 selection:text-white flex flex-col">
      {/* Header */}
      <header className="fixed top-0 w-full z-40 bg-slate-950/80 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-16 whitespace-nowrap flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight text-indigo-400 cursor-pointer" onClick={() => window.location.reload()}>
            <img
              src={`${import.meta.env.BASE_URL}logo.svg`}
              alt=""
              className="w-8 h-8 object-contain"
            />
            <span>오늘극장</span>
          </div>
          <nav className="flex gap-1 bg-slate-900 p-1 rounded-full border border-slate-800">
            <button
              onClick={() => { setActiveTab('home'); setResult(null); }}
              className={`px-2.5 sm:px-4 py-1.5 rounded-full text-sm font-medium transition-all ${activeTab === 'home' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
            >
              홈
            </button>
            <button
              onClick={() => { setActiveTab('history'); setResult(null); }}
              className={`px-2.5 sm:px-4 py-1.5 rounded-full text-sm font-medium transition-all ${activeTab === 'history' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
            >
              내 일기장
            </button>
            <button
              onClick={() => { setActiveTab('search'); setResult(null); }}
              className={`px-2.5 sm:px-4 py-1.5 rounded-full text-sm font-medium transition-all ${activeTab === 'search' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
            >
              검색
            </button>
          </nav>
        </div>
      </header>

      <main className="w-full max-w-4xl mx-auto px-6 pt-28 flex-1">

        {activeTab === 'home' && (
          <section className="text-center max-w-xl mx-auto [word-break:keep-all]">
            <Film className="mx-auto text-indigo-400 mb-5" size={36} />
            <h1 className="text-2xl md:text-4xl font-bold text-white">오늘극장 재출시 준비 중</h1>
            <p className="mt-6 leading-7 text-slate-300">
              일기 기반 영화 추천을 잠시 중단했어요.<br />
              일기가 기기 밖으로 나가지 않도록 이 기기에서만 분석하는 방식으로 바꾸고 있어요.
            </p>
            <p className="mt-5 text-sm leading-6 text-slate-400">
              영화 검색과 상세 조회는 계속 이용할 수 있어요.<br />
              이 기기에 저장된 기록은 내 일기장에서 확인하거나 삭제할 수 있어요.
            </p>
            <button onClick={() => setActiveTab('search')} className="mt-8 inline-flex items-center gap-2 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 font-semibold">
              <Search size={18} /> 영화 검색하기
            </button>
          </section>
        )}

        {/* History Section */}
        {activeTab === 'history' && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <div className="text-center space-y-2 mb-8">
                    <h1 className="text-3xl font-bold text-white">내 일기장</h1>
                    <p className="text-slate-400">지나간 감정과 추천받은 영화들을 모아봤어요.</p>
                </div>
                {history.length === 0 ? (
                    <div className="text-center py-20 text-slate-600 bg-slate-900/30 rounded-2xl border border-slate-800/50">
                        <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        <p>아직 작성된 일기가 없습니다.</p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {history.map((item) => (
                            <div key={item.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden p-6 hover:border-indigo-500/30 transition-colors">
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <span className="text-xs font-medium text-slate-500 bg-slate-800 px-2 py-1 rounded">{item.date}</span>
                                        <h3 className="text-xl font-bold mt-2 text-indigo-300">{item.emotion}</h3>
                                    </div>
                                    <button aria-label="기록 삭제" onClick={(e) => deleteHistoryItem(item.id, e)} className="text-slate-600 hover:text-red-400 transition-colors">
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                                <p className="text-slate-400 text-sm mb-6 bg-slate-950/50 p-3 rounded-lg">"{item.diaryPreview}"</p>

                                <h4 className="text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider">추천 영화</h4>
                                <div className="grid grid-cols-3 gap-4">
                                    {item.movies.map(movie => (
                                        <div key={movie.id} className="group cursor-pointer" onClick={() => openDetail(movie.id)}>
                                            <div className="aspect-[2/3] rounded-lg overflow-hidden bg-slate-800 mb-2">
                                                <img src={`https://image.tmdb.org/t/p/w200${movie.poster_path}`} alt={movie.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                                            </div>
                                            <p className="text-xs text-center text-slate-300 truncate group-hover:text-white">{movie.title}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </motion.div>
        )}

        {/* Search Section */}
        {activeTab === 'search' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
             <div className="text-center space-y-2 mb-8">
              <h1 className="text-3xl font-bold text-white">어떤 영화를 찾으세요?</h1>
              <p className="text-slate-400 text-sm">영화 상세에서 국내 OTT 시청 정보를 확인하세요.<br />OTT 정보 제공 · JustWatch</p>
            </div>
            <form onSubmit={handleSearch} className="relative">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="영화 제목 입력..."
                className="w-full bg-slate-900/50 border border-slate-800 rounded-full py-4 pl-6 pr-14 text-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
              />
              <button
                aria-label="제목 검색" type="submit"
                disabled={loading}
                className="absolute right-2 top-2 bottom-2 bg-indigo-600 hover:bg-indigo-500 rounded-full w-10 h-10 flex items-center justify-center text-white transition-all"
              >
                {loading ? <Loader2 className="animate-spin w-5 h-5" /> : <Search className="w-5 h-5" />}
              </button>
            </form>
          </motion.div>
        )}

        {activeTab === 'search' && result && (
            <motion.div className="mt-12" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                {result.movies && result.movies.length > 0 ? (
                  result.movies.map((movie, idx) => (
                    <MovieCard key={movie.id} movie={movie} index={idx} onClick={openDetail} />
                  ))
                ) : (
                   <div className="col-span-full text-center py-20 text-slate-500">
                      조건에 맞는 영화를 찾지 못했습니다. 다시 시도해보세요.
                   </div>
                )}
              </div>

            </motion.div>
        )}
      </main>

      <footer className="mt-12 px-6 py-7 text-center border-t border-slate-800 bg-slate-900/50">
        <h2 className="text-sm font-semibold text-slate-300">영화 정보 및 이미지 제공</h2>
        <a href="https://www.themoviedb.org" className="inline-block my-3">
          <img src={`${import.meta.env.BASE_URL}tmdb.svg`} className="w-24" alt="TMDB" />
        </a>
        <p lang="en" className="text-sm text-slate-300">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
        <p className="mt-2 text-sm text-slate-400">OTT 시청 정보 제공 · JustWatch</p>
      </footer>

      <AnimatePresence>
        {selectedMovie && <Modal movie={selectedMovie} onClose={() => setSelectedMovie(null)} />}
      </AnimatePresence>
    </div>
  );
}

export default App;
