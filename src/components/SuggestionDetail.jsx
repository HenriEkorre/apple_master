import { useEffect, useRef, useState } from "react";
import axios from "axios";
import MovieCard from "./MovieCard";

function formatTimestamp(value) {
	if (!value) return null;

	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return null;

	return new Intl.DateTimeFormat("fi-FI", {
		dateStyle: "medium",
		timeStyle: "short",
	}).format(date);
}

async function fetchUser(id) {
	if (!id) return "Ryhmän jäsen";
	const response = await axios.get(`/api/profile/${id}`);
	return response.data.username;
}
function ChatBubble({ author, children, movie, opening = false, createdAt }) {
	const timestamp = formatTimestamp(createdAt);

	if (opening) {
		return (
			<article className="w-full rounded-xl border border-gray-200 bg-gray-50 p-4 text-gray-900 dark:border-gray-700 dark:bg-gray-900/60 dark:text-gray-100">
				<div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(110px,0.65fr)_minmax(0,2fr)_minmax(180px,220px)]">
					<div className="flex items-start gap-2 border-b border-gray-200 pb-3 md:h-full md:flex-col md:items-start md:border-b-0 md:border-r md:pb-0 md:pr-4 dark:border-gray-700">
						<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
							{author.slice(0, 1)}
						</span>
						<div className="md:text-left">
							<p className="text-xs font-semibold text-gray-800 dark:text-gray-100">
								{author}
							</p>
							{timestamp && (
								<p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
									{timestamp}
								</p>
							)}
						</div>
					</div>
					<div className="min-w-0 py-1 md:px-2">
						{children && (
							<p className="whitespace-pre-wrap break-words text-sm leading-6">
								{children}
							</p>
						)}
					</div>
				</div>
			</article>
		);
	}

	return (
		<article className="flex gap-3 border-b border-gray-100 pb-4 last:border-b-0 dark:border-gray-700/70">
			<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-gray-600 dark:bg-gray-700 dark:text-gray-200">
				{author.slice(0, 1)}
			</span>
			<div className="min-w-0 flex-1">
				<div className="mb-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
					<p className="text-sm font-semibold text-gray-800 dark:text-gray-100">
						{author}
					</p>
					{timestamp && (
						<p className="text-xs text-gray-500 dark:text-gray-400">
							{timestamp}
						</p>
					)}
				</div>
				<p className="whitespace-pre-wrap break-words text-sm leading-6 text-gray-700 dark:text-gray-300">
					{children}
				</p>
			</div>
		</article>
	);
}

export default function SuggestionDetail({
	suggestionId,
	userId,
	canReply,
	onBack,
}) {
	const [detail, setDetail] = useState(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [reply, setReply] = useState("");
	const [sending, setSending] = useState(false);
	const [replyError, setReplyError] = useState(null);
	const repliesEndRef = useRef(null);

	useEffect(() => {
		let cancelled = false;

		const fetchSuggestion = async () => {
			try {
				setLoading(true);
				setError(null);
				const response = await axios.get(`/api/suggestions/${suggestionId}`, {
					withCredentials: true,
				});
				if (!cancelled) setDetail(response.data);
			} catch (requestError) {
				console.error("Virhe ehdotuksen haussa:", requestError);
				if (!cancelled) {
					setDetail(null);
					setError(
						requestError.response?.status === 404
							? "Ehdotusta ei löytynyt."
							: "Ehdotuksen lataaminen epäonnistui.",
					);
				}
			} finally {
				if (!cancelled) setLoading(false);
			}
		};

		fetchSuggestion();
		return () => {
			cancelled = true;
		};
	}, [suggestionId]);

	const replies = detail?.replies || [];

	useEffect(() => {
		repliesEndRef.current?.scrollIntoView({ behavior: "smooth" });
	}, [replies.length]);

	const handleSubmit = async (event) => {
		event.preventDefault();
		const bodyMd = reply.trim();
		if (!bodyMd || !canReply) return;

		setSending(true);
		setReplyError(null);

		try {
			const response = await axios.post(
				`/api/suggestions/${suggestionId}/replies`,
				{ body_md: bodyMd },
				{ withCredentials: true },
			);
			setDetail((current) =>
				current
					? { ...current, replies: [...current.replies, response.data] }
					: current,
			);
			setReply("");
		} catch (requestError) {
			console.error("Virhe vastauksen lähettämisessä:", requestError);
			setReplyError(
				requestError.response?.data?.message ||
					"Vastauksen lähettäminen epäonnistui.",
			);
		} finally {
			setSending(false);
		}
	};

	const suggestion = detail?.suggestion;
	const movie = suggestion?.movie;
	return (
		<section className="flex min-h-[70vh] w-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
			<article className="shrink-0 border-b border-gray-200 p-5 dark:border-gray-700">
				<nav aria-label="Murupolku" className="mb-3">
					<button
						type="button"
						onClick={onBack}
						className="cursor-pointer text-sm font-medium text-gray-500 transition hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400"
					>
						Ryhmän ehdotukset
					</button>
					<span className="mx-2 text-gray-400 dark:text-gray-600">/</span>
					<span className="text-sm text-gray-500 dark:text-gray-400">
						Keskustelu
					</span>
				</nav>

				{loading ? (
					<p className="text-sm text-gray-500 dark:text-gray-400">
						Ladataan ehdotusta...
					</p>
				) : error ? (
					<p className="text-sm text-red-600 dark:text-red-300">{error}</p>
				) : (
					<>
						<h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
							{movie?.title || "Tuntematon elokuva"}
						</h1>
						{movie && (
							<div className="self-center mt-4">
								<MovieCard movie={movie} compact />
							</div>
						)}
						<div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-500 dark:text-gray-400">
							<span className="font-medium text-indigo-600 dark:text-indigo-400">
								{Number(suggestion?.author_id) === Number(userId)
									? "Sinä"
									: suggestion.username}
							</span>
							{formatTimestamp(suggestion?.created_at) && (
								<>
									<span aria-hidden="true">·</span>
									<time dateTime={suggestion.created_at}>
										{formatTimestamp(suggestion.created_at)}
									</time>
								</>
							)}
							<span aria-hidden="true">·</span>
							<span>
								{replies.length}{" "}
								{replies.length === 1 ? "vastaus" : "vastausta"}
							</span>
						</div>
					</>
				)}
			</article>

			<div
				className="min-h-0 flex-1 overflow-y-auto p-5"
				aria-label="Ehdotuksen vastaukset"
			>
				{loading ? (
					<p className="text-center text-sm text-gray-500 dark:text-gray-400">
						Ladataan keskustelua...
					</p>
				) : error ? null : (
					<div className="space-y-6">
						{suggestion && (
							<ChatBubble
								author={
									Number(suggestion.author_id) === Number(userId)
										? "Sinä"
										: suggestion.username
								}
								createdAt={suggestion.created_at}
								movie={movie}
								opening
							>
								{suggestion.description_md}
							</ChatBubble>
						)}

						<section>
							<div className="mb-4 flex items-center justify-between border-b border-gray-200 pb-3 dark:border-gray-700">
								<h2 className="font-semibold text-gray-900 dark:text-gray-100">
									Vastaukset
								</h2>
								<span className="text-xs text-gray-500 dark:text-gray-400">
									{replies.length}
								</span>
							</div>
							{replies.length === 0 ? (
								<p className="py-3 text-center text-sm text-gray-500 dark:text-gray-400">
									Ei vielä vastauksia.
								</p>
							) : (
								<ul className="space-y-4">
									{replies.map((item) => {
										const isCurrentUser =
											Number(item.author_id) === Number(userId);

										return (
											<li key={item.id}>
												<ChatBubble
													author={isCurrentUser ? "Sinä" : item.username}
													createdAt={item.created_at}
												>
													{item.body_md}
												</ChatBubble>
											</li>
										);
									})}
								</ul>
							)}
						</section>
					</div>
				)}
				<div ref={repliesEndRef} />
			</div>

			<div className="shrink-0 border-t border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/40">
				{canReply ? (
					<form onSubmit={handleSubmit}>
						<div className="flex items-start gap-3">
							<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
								S
							</div>
							<div className="min-w-0 flex-1">
								<label htmlFor="suggestion-reply" className="sr-only">
									Kirjoita vastaus
								</label>
								<textarea
									id="suggestion-reply"
									value={reply}
									onChange={(event) => {
										setReply(event.target.value);
										setReplyError(null);
									}}
									maxLength={5000}
									rows={3}
									placeholder="Kirjoita vastaus..."
									disabled={sending || loading || Boolean(error)}
									className="w-full resize-y rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
								/>
								<div className="mt-2 flex items-center justify-between gap-3">
									{replyError ? (
										<p className="text-xs text-red-600 dark:text-red-300">
											{replyError}
										</p>
									) : (
										<p className="text-xs text-gray-500 dark:text-gray-400">
											Enintään 5000 merkkiä
										</p>
									)}
									<button
										type="submit"
										disabled={
											sending || !reply.trim() || loading || Boolean(error)
										}
										className="shrink-0 cursor-pointer rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-gray-700 disabled:opacity-50 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-white"
									>
										{sending ? "Lähetetään..." : "Vastaa"}
									</button>
								</div>
							</div>
						</div>
					</form>
				) : (
					<p className="text-center text-sm text-gray-500 dark:text-gray-400">
						Liity ryhmään osallistuaksesi keskusteluun.
					</p>
				)}
			</div>
		</section>
	);
}
