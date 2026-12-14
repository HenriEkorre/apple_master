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
			<p className="rounded-xl bg-[#C2410C]/10 p-4 text-sm text-[#C2410C] dark:text-[#FF7A45]">
				Kirjaudu sisään nähdäksesi profiilin.
			</p>
		);
	}

	if (loading) {
		return (
			<p className="p-4 text-sm text-[#5F565A] dark:text-[#A89FA3]">
				Ladataan profiilia...
			</p>
		);
	}

	if (error) {
		return (
			<p className="rounded-xl bg-[#C2410C]/10 p-4 text-sm text-[#C2410C] dark:text-[#FF7A45]">
				{error}
			</p>
		);
	}

	const user = Array.isArray(profile?.user) ? profile.user[0] : profile?.user;
	const groups = profile?.groups || [];
	const isOwnProfile =
		Boolean(loggedInUser?.id) && String(profileId) === String(loggedInUser.id);

	return (
		<div className="mx-auto max-w-6xl space-y-8 p-1 text-[#1C1819] dark:text-[#F5F1EE] md:p-4">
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
		<section className="rounded-2xl border border-[#E3DAD6] bg-[#FFFDFB] p-5 shadow-sm dark:border-[#322C30] dark:bg-[#181517] md:p-8">
			<div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex min-w-0 flex-col gap-6 sm:flex-row sm:items-center">
					<div className="flex size-24 shrink-0 items-center justify-center rounded-full bg-[#D62839] text-4xl font-bold text-[#F5F1EE]">
						{getInitial(user)}
					</div>
					<div className="min-w-0">
						<p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-[#B81F2F] dark:text-[#FF4D5E]">
							Profiili
						</p>
						<h1 className="truncate text-3xl font-bold">
							{user?.username || "Movie lover"}
						</h1>
						<p className="mt-1 text-sm text-[#5F565A] dark:text-[#A89FA3]">
							Jäsen vuodesta {memberYear}
						</p>
					</div>
				</div>

				{isOwnProfile && (
					<Link
						to="/settings"
						className="inline-flex shrink-0 items-center justify-center rounded-xl border border-[#E3DAD6] bg-[#F3EEEB] px-4 py-2 text-sm font-semibold text-[#1C1819] transition hover:border-[#B81F2F]/60 dark:border-[#322C30] dark:bg-[#0F0D0E]/60 dark:text-[#F5F1EE]"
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
				<p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B81F2F] dark:text-[#FF4D5E]">
					Mielipiteet
				</p>
				<h2 className="mt-1 text-2xl font-bold">Arvostelut</h2>
			</div>
			{loading ? (
				<div className="grid gap-3 sm:grid-cols-2" aria-busy="true">
					{[0, 1, 2, 3].map((item) => (
						<div
							key={item}
							className="h-36 animate-pulse rounded-xl bg-[#F3EEEB] dark:bg-[#231F22]"
						/>
					))}
				</div>
			) : error ? (
				<div className="rounded-xl border border-[#C2410C]/30 bg-[#C2410C]/10 p-4 text-sm text-[#C2410C] dark:text-[#FF7A45]">
					{error}
				</div>
			) : reviews.length === 0 ? (
				<div className="rounded-xl border border-[#E3DAD6] bg-[#FFFDFB] p-8 text-center text-sm text-[#5F565A] dark:border-[#322C30] dark:bg-[#181517] dark:text-[#A89FA3]">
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
										className="flex min-h-36 gap-3 rounded-xl border border-[#E3DAD6] bg-[#FFFDFB] p-3 shadow-sm transition hover:border-[#B81F2F]/60 dark:border-[#322C30] dark:bg-[#181517]"
									>
										{movie.poster_path ? (
											<img
												src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
												alt={movie.title || `Elokuva ${review.tmdb_movie_id}`}
												loading="lazy"
												className="h-full w-24 shrink-0 rounded-lg object-cover bg-[#F3EEEB] dark:bg-[#231F22]"
											/>
										) : (
											<div className="flex h-full w-24 shrink-0 items-center justify-center rounded-lg bg-[#F3EEEB] p-2 text-center text-[10px] text-[#5F565A] dark:bg-[#231F22] dark:text-[#A89FA3]">
												Ei kuvaa
											</div>
										)}

										<div className="min-w-0 flex-1">
											<h3 className="line-clamp-2 font-bold leading-tight">
												{movie.title || `Elokuva ${review.tmdb_movie_id}`}
												{year && (
													<span className="ml-1 text-xs font-normal text-[#5F565A] dark:text-[#A89FA3]">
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
												<p className="mt-1 break-words text-xs leading-relaxed text-[#5F565A] dark:text-[#A89FA3]">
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
								className="rounded-lg border border-[#E3DAD6] px-3 py-1.5 text-sm disabled:opacity-40 dark:border-[#322C30]"
							>
								Edellinen
							</button>
							<span className="text-xs text-[#5F565A] dark:text-[#A89FA3]">
								{page} / {pageCount}
							</span>
							<button
								type="button"
								onClick={() =>
									setPage((current) => Math.min(pageCount, current + 1))
								}
								disabled={page === pageCount}
								className="rounded-lg border border-[#E3DAD6] px-3 py-1.5 text-sm disabled:opacity-40 dark:border-[#322C30]"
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
				<p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B81F2F] dark:text-[#FF4D5E]">
					Yhteisö
				</p>
				<h2 className="mt-1 text-2xl font-bold">Ryhmät</h2>
			</div>
			{groups.length === 0 ? (
				<div className="rounded-xl border border-[#E3DAD6] bg-[#FFFDFB] p-6 text-sm text-[#5F565A] dark:border-[#322C30] dark:bg-[#181517] dark:text-[#A89FA3]">
					Et kuulu vielä mihinkään ryhmään.
				</div>
			) : (
				<div className="space-y-3">
					{groups.map((group) => (
						<Link
							key={group.id}
							to={group.link || `/groups/${group.id}`}
							className="flex items-center gap-3 rounded-xl border border-[#E3DAD6] bg-[#FFFDFB] p-4 transition hover:border-[#B81F2F]/60 dark:border-[#322C30] dark:bg-[#181517]"
						>
							<div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#D62839]/15 text-lg font-bold text-[#B81F2F] dark:text-[#FF4D5E]">
								{group.name?.charAt(0).toUpperCase() || "?"}
							</div>
							<div className="min-w-0">
								<h3 className="truncate font-bold">{group.name}</h3>
								<p className="mt-1 text-xs text-[#5F565A] dark:text-[#A89FA3]">
									{group.type || "Ryhmän jäsen"}
								</p>
							</div>
							<span className="ml-auto text-[#8C8387]">→</span>
						</Link>
					))}
				</div>
			)}
		</section>
	);
}