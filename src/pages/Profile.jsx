import { useEffect, useState } from "react";
import axios from "axios";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../AuthProvider";
import StarRating from "../components/StarRating";

function getInitial(user) {
	return (user?.username || user?.email || "U").trim().charAt(0).toUpperCase();
}

export default function Profile() {
	const { id } = useParams();
	const { user: loggedInUser, loading: authLoading } = useAuth();
	const profileId = id || loggedInUser?.id;
	const [profile, setProfile] = useState(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");

	useEffect(() => {
		if (authLoading) return;

		if (!profileId) return;

		let cancelled = false;

		async function fetchProfile() {
			try {
				setLoading(true);
				setError("");
				const response = await axios.get(`/api/profile/${profileId}`);
				if (!cancelled) setProfile(response.data);
			} catch (requestError) {
				console.error("Virhe profiilin haussa:", requestError);
				if (!cancelled) setError("Profiilin lataaminen epäonnistui.");
			} finally {
				if (!cancelled) setLoading(false);
			}
		}

		fetchProfile();
		return () => {
			cancelled = true;
		};
	}, [authLoading, profileId]);

	if (!authLoading && !profileId) {
		return (
			<p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300">
				Kirjaudu sisään nähdäksesi profiilin.
			</p>
		);
	}

	if (loading) {
		return (
			<p className="p-4 text-sm text-gray-500 dark:text-gray-400">
				Ladataan profiilia...
			</p>
		);
	}

	if (error) {
		return (
			<p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300">
				{error}
			</p>
		);
	}

	const user = Array.isArray(profile?.user) ? profile.user[0] : profile?.user;
	const groups = profile?.groups || [];
	const isOwnProfile =
		Boolean(loggedInUser?.id) && String(profileId) === String(loggedInUser.id);

	return (
		<div className="mx-auto max-w-6xl space-y-8 p-1 text-gray-900 dark:text-white md:p-4">
			<ProfileHeader user={user} isOwnProfile={isOwnProfile} />
			<div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
				<Reviews profileId={profileId} />
				<Groups groups={groups} />
			</div>
		</div>
	);
}

function ProfileHeader({ user, isOwnProfile }) {
	const memberYear = user?.created_at
		? new Date(user.created_at).getFullYear()
		: "—";

	return (
		<section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800 md:p-8">
			<div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex min-w-0 flex-col gap-6 sm:flex-row sm:items-center">
					<div className="flex size-24 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-4xl font-bold text-white">
						{getInitial(user)}
					</div>
					<div className="min-w-0">
						<p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
							Profiili
						</p>
						<h1 className="truncate text-3xl font-bold">
							{user?.username || "Movie lover"}
						</h1>
						<p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
							Jäsen vuodesta {memberYear}
						</p>
					</div>
				</div>

				{isOwnProfile && (
					<Link
						to="/settings"
						className="inline-flex shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-sm font-semibold text-gray-900 transition hover:border-indigo-500/60 dark:border-gray-700 dark:bg-gray-900/60 dark:text-white"
					>
						Asetukset
					</Link>
				)}
			</div>
		</section>
	);
}

function Reviews({ profileId }) {
	const [reviews, setReviews] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [page, setPage] = useState(1);
	const pageSize = 4;

	useEffect(() => {
		if (!profileId) return;

		let cancelled = false;

		async function fetchReviews() {
			try {
				setLoading(true);
				setError("");
				const response = await axios.get(`/api/reviews/user/${profileId}`, {
					withCredentials: true,
				});
				if (!cancelled) {
					setReviews(response.data);
					setPage(1);
				}
			} catch (requestError) {
				console.error("Virhe profiilin arvostelujen haussa:", requestError);
				if (!cancelled) setError("Arvostelujen lataaminen epäonnistui.");
			} finally {
				if (!cancelled) setLoading(false);
			}
		}

		fetchReviews();
		return () => {
			cancelled = true;
		};
	}, [profileId]);

	const pageCount = Math.ceil(reviews.length / pageSize);
	const visibleReviews = reviews.slice((page - 1) * pageSize, page * pageSize);

	return (
		<section>
			<div className="mb-4">
				<p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
					Mielipiteet
				</p>
				<h2 className="mt-1 text-2xl font-bold">Arvostelut</h2>
			</div>
			{loading ? (
				<div className="grid gap-3 sm:grid-cols-2" aria-busy="true">
					{[0, 1, 2, 3].map((item) => (
						<div
							key={item}
							className="h-36 animate-pulse rounded-xl bg-gray-200 dark:bg-gray-700"
						/>
					))}
				</div>
			) : error ? (
				<div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300">
					{error}
				</div>
			) : reviews.length === 0 ? (
				<div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
					Ei vielä arvosteluja.
				</div>
			) : (
				<>
					<ul className="grid gap-3 sm:grid-cols-2">
						{visibleReviews.map((review) => {
							const movie = review.movie || {};
							const year = movie.release_date
								? movie.release_date.split("-")[0]
								: null;

							return (
								<li key={review.id}>
									<Link
										to={`/movie/${review.tmdb_movie_id}`}
										className="flex min-h-36 gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm transition hover:border-indigo-500/60 dark:border-gray-700 dark:bg-gray-800"
									>
										{movie.poster_path ? (
											<img
												src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
												alt={movie.title || `Elokuva ${review.tmdb_movie_id}`}
												loading="lazy"
												className="h-full w-24 shrink-0 rounded-lg object-cover bg-gray-200 dark:bg-gray-700"
											/>
										) : (
											<div className="flex h-full w-24 shrink-0 items-center justify-center rounded-lg bg-gray-200 p-2 text-center text-[10px] text-gray-500 dark:bg-gray-700 dark:text-gray-400">
												Ei kuvaa
											</div>
										)}

										<div className="min-w-0 flex-1">
											<h3 className="line-clamp-2 font-bold leading-tight">
												{movie.title || `Elokuva ${review.tmdb_movie_id}`}
												{year && (
													<span className="ml-1 text-xs font-normal text-gray-500 dark:text-gray-400">
														({year})
													</span>
												)}
											</h3>
											<div className="mt-1 flex items-center gap-1.5">
												<StarRating value={review.rating} size="sm" />
												<span className="text-xs font-semibold">
													{review.rating} / 5
												</span>
											</div>
											{review.comment && (
												<p className="mt-1 break-words text-xs leading-relaxed text-gray-600 dark:text-gray-300">
													{review.comment}
												</p>
											)}
										</div>
									</Link>
								</li>
							);
						})}
					</ul>

					{pageCount > 1 && (
						<nav
							className="mt-4 flex items-center justify-center gap-2"
							aria-label="Arvostelusivut"
						>
							<button
								type="button"
								onClick={() => setPage((current) => Math.max(1, current - 1))}
								disabled={page === 1}
								className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-gray-700"
							>
								Edellinen
							</button>
							<span className="text-xs text-gray-500 dark:text-gray-400">
								{page} / {pageCount}
							</span>
							<button
								type="button"
								onClick={() =>
									setPage((current) => Math.min(pageCount, current + 1))
								}
								disabled={page === pageCount}
								className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-gray-700"
							>
								Seuraava
							</button>
						</nav>
					)}
				</>
			)}
		</section>
	);
}

function Groups({ groups }) {
	return (
		<section>
			<div className="mb-4">
				<p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
					Yhteisö
				</p>
				<h2 className="mt-1 text-2xl font-bold">Ryhmät</h2>
			</div>
			{groups.length === 0 ? (
				<div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
					Et kuulu vielä mihinkään ryhmään.
				</div>
			) : (
				<div className="space-y-3">
					{groups.map((group) => (
						<Link
							key={group.id}
							to={group.link || `/groups/${group.id}`}
							className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 transition hover:border-indigo-500/60 dark:border-gray-700 dark:bg-gray-800"
						>
							<div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-lg font-bold text-indigo-600 dark:text-indigo-400">
								{group.name?.charAt(0).toUpperCase() || "?"}
							</div>
							<div className="min-w-0">
								<h3 className="truncate font-bold">{group.name}</h3>
								<p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
									{group.type || "Ryhmän jäsen"}
								</p>
							</div>
							<span className="ml-auto text-gray-400">→</span>
						</Link>
					))}
				</div>
			)}
		</section>
	);
}