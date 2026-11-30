import { useState, useEffect, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../AuthProvider";
import CreateGroupListModal from "../components/CreateGroupListModal";
import CreateSuggestionModal from "../components/CreateSuggestionModal";
import SuggestionDetail from "../components/SuggestionDetail";

export default function GroupDetail() {
	const { id } = useParams();
	const navigate = useNavigate();
	const { user } = useAuth();

	const [group, setGroup] = useState(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);

	const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
	const [leaving, setLeaving] = useState(false);
	const [leaveError, setLeaveError] = useState(null);
	const [joining, setJoining] = useState(false);

	// Ryhmälistan luontimodaalin avaaminen ja sulkeminen
	const [isGroupListModalOpen, setIsGroupListModalOpen] = useState(false);

	// Saadun kutsun hyväksyminen / hylkääminen
	const [respondBusy, setRespondBusy] = useState(false);
	const [actionError, setActionError] = useState(null);

	// Kutsun lähettäminen (admin, suljettu ryhmä)
	const [inviteUsername, setInviteUsername] = useState("");
	const [inviting, setInviting] = useState(false);
	const [inviteError, setInviteError] = useState(null);
	const [inviteSuccess, setInviteSuccess] = useState(null);

	// Jäsenten hallinta (admin)
	const [memberError, setMemberError] = useState(null);
	const [busyUserId, setBusyUserId] = useState(null);

	// Ryhmän listat
	const [groupLists, setGroupLists] = useState([]);
	const [listsLoading, setListsLoading] = useState(false);
	const [listsError, setListsError] = useState(null);

	const [suggestions, setSuggestions] = useState([]);
	const [suggestionsLoading, setSuggestionsLoading] = useState(false);
	const [suggestionsError, setSuggestionsError] = useState(null);
	const [selectedSuggestionId, setSelectedSuggestionId] = useState(null);
	const [isSuggestionModalOpen, setIsSuggestionModalOpen] = useState(false);

	const fetchGroupSuggestions = useCallback(
		async (canViewSuggestions) => {
			if (!canViewSuggestions) {
				setSuggestions([]);
				setSuggestionsError(null);
				setSuggestionsLoading(false);
				return;
			}

			try {
				setSuggestions([]);
				setSuggestionsLoading(true);
				setSuggestionsError(null);
				const response = await axios.get(`/api/groups/${id}/suggestions`, {
					withCredentials: true,
				});
				setSuggestions(response.data);
			} catch (err) {
				console.error("Virhe ryhmän ehdotusten haussa:", err);
				setSuggestionsError("Ryhmän ehdotusten lataaminen epäonnistui.");
			} finally {
				setSuggestionsLoading(false);
			}
		},
		[id],
	);

	// Haetaan yksittäisen ryhmän tiedot suoraan backendistä.
	// showSpinner = false, kun päivitetään olemassa olevaa näkymää (ei vilkuta koko sivua)
	const fetchGroupDetail = useCallback(
		async (showSpinner = true) => {
			try {
				if (showSpinner) {
					setLoading(true);
					setSelectedSuggestionId(null);
					setIsSuggestionModalOpen(false);
				}
				setError(null);
				const response = await axios.get(`/api/groups/${id}`, {
					withCredentials: true,
				});
				setGroup(response.data);
				fetchGroupSuggestions(
					response.data.type === "public" || response.data.isMember,
				);
			} catch (err) {
				console.error("Virhe ryhmän haussa:", err);
				setGroup(null);
				fetchGroupSuggestions(false);
				setError(
					err.response?.status === 404
						? "Ryhmää ei löytynyt."
						: "Ryhmän tietojen lataaminen epäonnistui.",
				);
			} finally {
				if (showSpinner) setLoading(false);
			}
		},
		[id, fetchGroupSuggestions],
	);

	useEffect(() => {
		fetchGroupDetail();
	}, [fetchGroupDetail]);

	// Haetaan ryhmän listat (vain jäsenille)
	const fetchGroupLists = useCallback(async () => {
		try {
			setListsLoading(true);
			setListsError(null);
			const response = await axios.get(`/api/lists/group/${id}`, {
				withCredentials: true,
			});
			setGroupLists(response.data);
		} catch (err) {
			console.error("Virhe ryhmän listojen haussa:", err);
			setListsError("Ryhmän listojen lataaminen epäonnistui.");
		} finally {
			setListsLoading(false);
		}
	}, [id]);

	const isGroupMember = group?.isMember;

	useEffect(() => {
		// Listat haetaan vain jäsenille
		if (!isGroupMember) {
			setGroupLists([]);
			return;
		}

		// Tyhjennetään edellisen ryhmän listat, kun siirrytään ryhmästä toiseen
		setGroupLists([]);
		fetchGroupLists();

		// Päivitetään lista, kun jokin lista muuttuu (nimi, poisto, elokuvat)
		window.addEventListener("lists-changed", fetchGroupLists);
		return () => window.removeEventListener("lists-changed", fetchGroupLists);
	}, [isGroupMember, fetchGroupLists]);

	// Suljetaan modaali Escape-näppäimellä
	useEffect(() => {
		if (!isLeaveModalOpen) return;

		const handleKeyDown = (e) => {
			if (e.key === "Escape" && !leaving) closeLeaveModal();
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [isLeaveModalOpen, leaving]);

	const openLeaveModal = () => {
		setLeaveError(null);
		setIsLeaveModalOpen(true);
	};

	const closeLeaveModal = () => {
		setIsLeaveModalOpen(false);
		setLeaveError(null);
	};

	// Liity julkiseen ryhmään
	const handleJoinGroup = async () => {
		try {
			setJoining(true);
			setActionError(null);
			await axios.post(`/api/groups/${id}/join`, {}, { withCredentials: true });
			// Haetaan tiedot uudelleen, jotta nappi ja jäsenlista päivittyvät
			await fetchGroupDetail(false);
			window.dispatchEvent(new Event("groups-changed"));
		} catch (err) {
			console.error("Virhe ryhmään liittymisessä:", err);
			alert(err.response?.data?.message || "Liittyminen epäonnistui");
		} finally {
			setJoining(false);
		}
	};

	// Hyväksy saatu kutsu suljettuun ryhmään
	const handleAcceptInvitation = async () => {
		try {
			setRespondBusy(true);
			setActionError(null);
			await axios.post(
				`/api/groups/${id}/accept`,
				{},
				{ withCredentials: true },
			);
			await fetchGroupDetail(false);
			window.dispatchEvent(new Event("groups-changed"));
		} catch (err) {
			console.error("Virhe kutsun hyväksymisessä:", err);
			setActionError(
				err.response?.data?.message || "Kutsun hyväksyminen epäonnistui",
			);
		} finally {
			setRespondBusy(false);
		}
	};

	// Hylkää saatu kutsu (poistaa oman odottavan rivin)
	const handleDeclineInvitation = async () => {
		try {
			setRespondBusy(true);
			setActionError(null);
			await axios.delete(`/api/groups/${id}/membership`, {
				withCredentials: true,
			});
			await fetchGroupDetail(false);
			window.dispatchEvent(new Event("invitations-changed"));
		} catch (err) {
			console.error("Virhe kutsun hylkäämisessä:", err);
			setActionError(
				err.response?.data?.message || "Kutsun hylkääminen epäonnistui",
			);
		} finally {
			setRespondBusy(false);
		}
	};

	// Poistu ryhmästä
	// Jos olet ryhmän viimeinen jäsen, backend poistaa koko ryhmän
	const handleLeaveGroup = async () => {
		try {
			setLeaving(true);
			setLeaveError(null);
			await axios.delete(`/api/groups/${id}/membership`, {
				withCredentials: true,
			});
			// Kerrotaan sivupalkille, että ryhmälista on muuttunut
			window.dispatchEvent(new Event("groups-changed"));
			setIsLeaveModalOpen(false);
			navigate("/groups");
		} catch (err) {
			console.error("Virhe ryhmästä poistumisessa:", err);
			// Virhe näytetään modaalissa (esim. viimeinen ylläpitäjä ei voi poistua)
			setLeaveError(err.response?.data?.message || "Poistuminen epäonnistui");
		} finally {
			setLeaving(false);
		}
	};

	// Admin lähettää kutsun käyttäjänimellä
	const handleInvite = async (e) => {
		e.preventDefault();
		const username = inviteUsername.trim();
		if (!username) return;

		try {
			setInviting(true);
			setInviteError(null);
			setInviteSuccess(null);
			await axios.post(
				`/api/groups/${id}/invitations`,
				{ username },
				{ withCredentials: true },
			);
			setInviteUsername("");
			setInviteSuccess(`Kutsu lähetettiin käyttäjälle ${username}`);
			await fetchGroupDetail(false);
		} catch (err) {
			console.error("Virhe kutsun lähetyksessä:", err);
			setInviteError(
				err.response?.data?.message || "Kutsun lähetys epäonnistui",
			);
		} finally {
			setInviting(false);
		}
	};

	// Admin poistaa jäsenen tai peruu lähettämänsä kutsun
	const handleRemoveMember = async (member) => {
		const question =
			member.status === "pending"
				? `Perutaanko käyttäjän ${member.username} kutsu?`
				: `Poistetaanko ${member.username} ryhmästä?`;
		if (!window.confirm(question)) return;

		try {
			setBusyUserId(member.user_id);
			setMemberError(null);
			await axios.delete(`/api/groups/${id}/members/${member.user_id}`, {
				withCredentials: true,
			});
			await fetchGroupDetail(false);
		} catch (err) {
			console.error("Virhe jäsenen poistamisessa:", err);
			setMemberError(
				err.response?.data?.message || "Jäsenen poistaminen epäonnistui",
			);
		} finally {
			setBusyUserId(null);
		}
	};

	// Admin nimeää jäsenen ylläpitäjäksi tai poistaa ylläpitäjän roolin
	const handleChangeRole = async (member, role) => {
		try {
			setBusyUserId(member.user_id);
			setMemberError(null);
			await axios.patch(
				`/api/groups/${id}/members/${member.user_id}`,
				{ role },
				{ withCredentials: true },
			);
			await fetchGroupDetail(false);
		} catch (err) {
			console.error("Virhe roolin vaihdossa:", err);
			setMemberError(
				err.response?.data?.message || "Roolin vaihto epäonnistui",
			);
		} finally {
			setBusyUserId(null);
		}
	};

	// Avataan luotu ryhmälista onnistuneen luonnin jälkeen
	const handleGroupListCreated = (newList) => {
		setIsGroupListModalOpen(false);

		if (newList?.id) {
			navigate(`/lists/${newList.id}`);
		}
	};

	if (loading) {
		return (
			<div className="max-w-4xl mx-auto p-6 text-gray-900 dark:text-white text-center">
				<p>Ladataan ryhmää...</p>
			</div>
		);
	}

	if (error || !group) {
		return (
			<div className="max-w-4xl mx-auto p-6 text-gray-900 dark:text-white">
				<p>{error || "Ryhmää ei löytynyt."}</p>
				<Link
					to="/groups"
					className="text-indigo-600 dark:text-indigo-400 hover:underline mt-2 inline-block"
				>
					← Takaisin ryhmiin
				</Link>
			</div>
		);
	}

	const isClosed = group.type === "closed";
	const canViewSuggestions = group.type === "public" || group.isMember;
	const isSuggestionOpen = Boolean(selectedSuggestionId);

	const handleSuggestionCreated = async (suggestion) => {
		setIsSuggestionModalOpen(false);
		if (suggestion?.id) {
			await fetchGroupSuggestions(canViewSuggestions);
			setSelectedSuggestionId(suggestion.id);
		}
	};

	// Suljetun ryhmän jäsenlista näytetään vain jäsenille (backend palauttaa muille null)
	const membersHidden = group.members === null || group.members === undefined;
	const members = group.members || [];

	// Aktiiviset jäsenet ja lähetetyt kutsut (pending) erikseen
	const activeMembers = members.filter((m) => m.status === "active");
	const invitedMembers = members.filter((m) => m.status === "pending");

	// Oma tila ryhmässä: 'active' | 'pending' (kutsuttu) | null
	const myStatus = group.myStatus || (group.isMember ? "active" : null);
	const isAdmin = group.isMember && group.myRole === "admin";

	// Poistumissääntöjen esitarkistus (backend tarkistaa nämä aina myös)
	const adminCount = activeMembers.filter((m) => m.role === "admin").length;
	const isOnlyMember = group.isMember && activeMembers.length === 1;
	const isLastAdminWithOthers =
		isAdmin && adminCount === 1 && activeMembers.length > 1;

	const renderMemberRow = (member) => {
		const isSelf = member.user_id === user?.id;
		const isInvited = member.status === "pending";
		const busy = busyUserId === member.user_id;

		return (
			<li
				key={member.id}
				className={`text-sm text-gray-700 dark:text-gray-300 flex gap-2 bg-gray-100 dark:bg-gray-900/40 p-2.5 rounded-lg border border-gray-200 dark:border-gray-700/50 ${
					isSuggestionOpen ? "items-stretch" : "justify-between items-center"
				}`}
			>
				<span className="font-medium truncate min-w-0">
					{member.username}
					{isSelf && " (sinä)"}
				</span>

				<div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
					<span className="text-xs px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-indigo-700 dark:text-indigo-300 uppercase font-semibold">
						{isInvited ? "kutsuttu" : member.role}
					</span>

					{/* Hallintanapit näkyvät vain adminille, eikä omalle rivillesi */}
					{isAdmin && !isSelf && (
						<>
							{!isInvited && (
								<button
									type="button"
									disabled={busy}
									onClick={() =>
										handleChangeRole(
											member,
											member.role === "admin" ? "member" : "admin",
										)
									}
									className="text-xs px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition cursor-pointer disabled:opacity-50"
								>
									{member.role === "admin" ? "Poista admin" : "Nimeä admin"}
								</button>
							)}

							{/* Ylläpitäjää ei voi poistaa suoraan, rooli pitää ensin poistaa */}
							{(isInvited || member.role !== "admin") && (
								<button
									type="button"
									disabled={busy}
									onClick={() => handleRemoveMember(member)}
									className="text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-600 dark:text-red-400 hover:bg-red-500/30 transition cursor-pointer disabled:opacity-50"
								>
									{isInvited ? "Peru kutsu" : "Poista"}
								</button>
							)}
						</>
					)}
				</div>
			</li>
		);
	};

	// Otsikkokortin oikean reunan toiminto riippuu käyttäjän tilasta
	const renderHeaderAction = (compact = false) => {
		if (group.isMember) {
			return (
				<button
					onClick={openLeaveModal}
					className={`px-4 py-2 rounded-lg text-sm font-semibold bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/30 hover:bg-red-500/30 transition shrink-0 cursor-pointer ${
						compact ? "hidden" : ""
					}`}
				>
					{compact ? "-" : "Poistu ryhmästä"}
				</button>
			);
		}

		// Käyttäjä on saanut kutsun suljettuun ryhmään
		if (myStatus === "pending") {
			return (
				<div className="flex items-center gap-2 shrink-0">
					<button
						onClick={handleAcceptInvitation}
						disabled={respondBusy}
						className="px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow transition cursor-pointer disabled:opacity-50"
					>
						Hyväksy kutsu
					</button>
					<button
						onClick={handleDeclineInvitation}
						disabled={respondBusy}
						className="px-4 py-2 rounded-lg text-sm font-semibold bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition cursor-pointer disabled:opacity-50"
					>
						Hylkää
					</button>
				</div>
			);
		}

		// Suljettuun ryhmään pääsee vain kutsulla
		if (isClosed) {
			return (
				<span className="text-xs text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 px-3 py-2 rounded-lg shrink-0">
					Vain kutsulla
				</span>
			);
		}

		// Julkinen ryhmä: liity suoraan
		return (
			<button
				onClick={handleJoinGroup}
				disabled={joining}
				aria-label={compact ? "Liity ryhmään" : undefined}
				title={compact ? "Liity ryhmään" : undefined}
				className={`rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow transition shrink-0 cursor-pointer disabled:opacity-50 ${
					compact ? "hidden" : "px-4 py-2"
				}`}
			>
				{compact ? "+" : joining ? "Liitytään..." : "Liity ryhmään"}
			</button>
		);
	};

	const renderGroupHeader = (compact = false) => (
		<div
			className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl flex gap-4 ${
				compact
					? "items-start justify-between p-4"
					: "mb-6 flex-col justify-between p-6 md:flex-row md:items-center"
			}`}
		>
			<div className="min-w-0">
				<div className="flex flex-wrap items-center gap-2 mb-2">
					<h1
						className={`${compact ? "text-xl" : "text-2xl"} font-bold break-words`}
					>
						{group.name}
					</h1>
					<span
						className={`text-[10px] uppercase font-bold px-2.5 py-1 rounded ${
							group.type === "public"
								? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400"
								: "bg-amber-500/20 text-amber-700 dark:text-amber-400"
						}`}
					>
						{group.type}
					</span>
				</div>
				<p
					className={`text-gray-700 dark:text-gray-300 text-sm break-words ${compact ? "hidden" : ""}`}
				>
					{group.description || "Ei kuvausta"}
				</p>
				{myStatus === "pending" && (
					<p className="text-xs text-indigo-700 dark:text-indigo-300 mt-2">
						Sinut on kutsuttu tähän ryhmään.
					</p>
				)}
			</div>

			{renderHeaderAction(compact)}
		</div>
	);

	const renderMembersPanel = () => (
		<section className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5">
			<h3 className="font-bold text-lg mb-3">Jäsenet</h3>

			{memberError && (
				<div className="mb-3 p-3 bg-red-500/20 border border-red-500/50 text-red-700 dark:text-red-300 text-xs rounded-xl">
					{memberError}
				</div>
			)}

			{membersHidden ? (
				<p className="text-sm text-gray-500 dark:text-gray-400">
					Jäsenlista näkyy vain ryhmän jäsenille.
					{group.member_count !== undefined &&
						` Ryhmässä on ${group.member_count} jäsentä.`}
				</p>
			) : members.length > 0 ? (
				<div className="space-y-4">
					<ul className="space-y-2">{activeMembers.map(renderMemberRow)}</ul>

					{isAdmin && invitedMembers.length > 0 && (
						<div>
							<h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
								Lähetetyt kutsut
							</h4>
							<ul className="space-y-2">
								{invitedMembers.map(renderMemberRow)}
							</ul>
						</div>
					)}
				</div>
			) : (
				<p className="text-sm text-gray-500 dark:text-gray-400">
					Ei jäseniä vielä.
				</p>
			)}

			{isAdmin && isClosed && (
				<form
					onSubmit={handleInvite}
					className="mt-5 pt-4 border-t border-gray-200 dark:border-gray-700"
				>
					<label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
						Kutsu käyttäjä
					</label>
					<div className="flex gap-2">
						<input
							type="text"
							value={inviteUsername}
							onChange={(e) => setInviteUsername(e.target.value)}
							placeholder="Käyttäjänimi"
							className="flex-1 min-w-0 px-3 py-2 bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white text-sm focus:outline-none focus:border-indigo-500"
						/>
						<button
							type="submit"
							disabled={inviting || !inviteUsername.trim()}
							className="px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer disabled:opacity-50 shrink-0"
						>
							{inviting ? "Lähetetään..." : "Kutsu"}
						</button>
					</div>
					{inviteError && (
						<p className="mt-2 text-xs text-red-700 dark:text-red-300">
							{inviteError}
						</p>
					)}
					{inviteSuccess && (
						<p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">
							{inviteSuccess}
						</p>
					)}
				</form>
			)}
		</section>
	);

	return (
		<div className="max-w-4xl mx-auto p-4 md:p-6 text-gray-900 dark:text-white relative">
			<button
				onClick={() => navigate(-1)}
				className="text-sm bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700 px-4 py-2 rounded-lg text-indigo-600 dark:text-indigo-400 font-semibold transition mb-6 inline-flex items-center gap-2 cursor-pointer"
			>
				← Takaisin
			</button>

			{isSuggestionOpen ? (
				<div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,7fr)]">
					<aside className="space-y-5">
						{renderGroupHeader(true)}
						{actionError && (
							<div className="rounded-xl border border-red-500/50 bg-red-500/20 p-3 text-xs text-red-700 dark:text-red-300">
								{actionError}
							</div>
						)}
						{renderMembersPanel()}
					</aside>
					<SuggestionDetail
						suggestionId={selectedSuggestionId}
						userId={user?.id}
						canReply={Boolean(group.isMember)}
						onBack={() => setSelectedSuggestionId(null)}
					/>
				</div>
			) : (
				<>
					{renderGroupHeader()}

					{actionError && (
						<div className="mb-6 rounded-xl border border-red-500/50 bg-red-500/20 p-3 text-xs text-red-700 dark:text-red-300">
							{actionError}
						</div>
					)}

					<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
						{renderMembersPanel()}

						<section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
							<div className="mb-3 flex items-center justify-between gap-3">
								<h3 className="font-bold text-lg">Ehdotukset</h3>
								{isGroupMember && (
									<button
										type="button"
										onClick={() => setIsSuggestionModalOpen(true)}
										className="shrink-0 cursor-pointer rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow transition hover:bg-indigo-700"
									>
										Luo ehdotus
									</button>
								)}
							</div>

							{!canViewSuggestions ? (
								<p className="text-sm text-gray-500 dark:text-gray-400">
									Ehdotukset näkyvät vain ryhmän jäsenille.
								</p>
							) : suggestionsLoading && suggestions.length === 0 ? (
								<p className="text-sm text-gray-500 dark:text-gray-400">
									Ladataan ehdotuksia...
								</p>
							) : suggestionsError ? (
								<p className="text-sm text-red-700 dark:text-red-300">
									{suggestionsError}
								</p>
							) : suggestions.length === 0 ? (
								<p className="text-sm text-gray-500 dark:text-gray-400">
									Ryhmällä ei ole vielä elokuvaehdotuksia.
								</p>
							) : (
								<ul className="space-y-3">
									{suggestions.map((suggestion) => {
										const movie = suggestion.movie;
										const posterUrl = movie?.poster_path
											? `https://image.tmdb.org/t/p/w185${movie.poster_path}`
											: null;

										return (
											<li
												key={suggestion.id}
												className="flex gap-3 rounded-lg border border-gray-200 bg-gray-100 p-3 dark:border-gray-700/50 dark:bg-gray-900/40"
											>
												<Link
													to={`/movie/${suggestion.tmdb_movie_id}`}
													className="shrink-0"
												>
													{posterUrl ? (
														<img
															src={posterUrl}
															alt=""
															loading="lazy"
															className="h-20 w-14 rounded object-cover"
														/>
													) : (
														<div className="h-20 w-14 rounded bg-gray-200 dark:bg-gray-700" />
													)}
												</Link>

												<div className="min-w-0">
													<button
														type="button"
														onClick={() =>
															setSelectedSuggestionId(suggestion.id)
														}
														className="cursor-pointer text-left font-semibold hover:text-indigo-600 dark:hover:text-indigo-400"
													>
														{movie?.title || "Tuntematon elokuva"}
													</button>
													{movie?.release_date && (
														<p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
															{movie.release_date.slice(0, 4)}
														</p>
													)}
													{suggestion.description_md && (
														<p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300">
															{suggestion.description_md}
														</p>
													)}
													<p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
														{suggestion.interest_count === 1
															? "1 kiinnostunut"
															: `${suggestion.interest_count ?? 0} kiinnostunutta`}
													</p>
												</div>
											</li>
										);
									})}
								</ul>
							)}
						</section>
					</div>

					{/* Ryhmän listat säilyvät ehdotusten alapuolella koko sisällön leveydellä */}
					<section className="mt-6 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
						<div className="mb-4 flex items-center justify-between gap-3">
							<div>
								<h3 className="font-bold text-lg">Ryhmän listat</h3>
								<p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
									Ryhmän yhteiset elokuvalistat
								</p>
							</div>

							{isAdmin && (
								<button
									type="button"
									onClick={() => setIsGroupListModalOpen(true)}
									className="shrink-0 cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-indigo-700"
								>
									+ Luo lista
								</button>
							)}
						</div>

						{!group.isMember ? (
							<p className="text-sm text-gray-500 dark:text-gray-400">
								Ryhmän listat näkyvät vain ryhmän jäsenille.
							</p>
						) : listsLoading && groupLists.length === 0 ? (
							<p className="text-sm text-gray-500 dark:text-gray-400">
								Ladataan listoja...
							</p>
						) : listsError ? (
							<p className="text-sm text-red-700 dark:text-red-300">
								{listsError}
							</p>
						) : groupLists.length === 0 ? (
							<p className="text-sm text-gray-500 dark:text-gray-400">
								Ryhmällä ei ole vielä listoja.
								{isAdmin && ' Luo ensimmäinen painamalla "+ Luo lista".'}
							</p>
						) : (
							<ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
								{groupLists.map((list) => (
									<li key={list.id}>
										<Link
											to={`/lists/${list.id}`}
											className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-100 p-2.5 transition hover:border-indigo-500/60 dark:border-gray-700/50 dark:bg-gray-900/40"
										>
											<span className="truncate font-medium">{list.title}</span>
											<span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">
												{list.movie_count === 1
													? "1 elokuva"
													: `${list.movie_count ?? 0} elokuvaa`}
											</span>
										</Link>
									</li>
								))}
							</ul>
						)}
					</section>
				</>
			)}

			{/* Poistumisen vahvistusmodaali */}
			{isLeaveModalOpen && (
				<div
					className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
					onMouseDown={(e) => {
						if (e.target === e.currentTarget && !leaving) closeLeaveModal();
					}}
				>
					<div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
						<h2 className="text-lg font-bold mb-2">Poistu ryhmästä?</h2>

						{isOnlyMember ? (
							<p className="text-sm text-gray-700 dark:text-gray-300 mb-5">
								Olet ryhmän <strong>{group.name}</strong> ainoa jäsen. Jos
								poistut, ryhmä poistetaan pysyvästi.
							</p>
						) : (
							<p className="text-sm text-gray-700 dark:text-gray-300 mb-5">
								Haluatko varmasti poistua ryhmästä <strong>{group.name}</strong>
								?{isClosed && " Takaisin pääset vain uudella kutsulla."}
							</p>
						)}

						{isLastAdminWithOthers && (
							<div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs rounded-xl">
								Olet ryhmän ainoa ylläpitäjä. Nimeä ensin toinen ylläpitäjä
								jäsenlistasta, jotta voit poistua.
							</div>
						)}

						{leaveError && (
							<div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 text-red-700 dark:text-red-300 text-xs rounded-xl">
								{leaveError}
							</div>
						)}

						<div className="flex justify-end gap-3">
							<button
								type="button"
								onClick={closeLeaveModal}
								disabled={leaving}
								className="px-4 py-2 rounded-xl text-sm font-semibold bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition cursor-pointer disabled:opacity-50"
							>
								Peruuta
							</button>
							<button
								type="button"
								onClick={handleLeaveGroup}
								disabled={leaving || isLastAdminWithOthers}
								className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-600 hover:bg-red-700 text-white transition cursor-pointer disabled:opacity-50"
							>
								{leaving
									? "Poistutaan..."
									: isOnlyMember
										? "Poista ryhmä"
										: "Poistu"}
							</button>
						</div>
					</div>
				</div>
			)}

			<CreateGroupListModal
				groupId={id}
				isOpen={isGroupListModalOpen}
				onClose={() => setIsGroupListModalOpen(false)}
				onListCreated={handleGroupListCreated}
			/>
			{isSuggestionModalOpen && (
				<CreateSuggestionModal
					groupId={id}
					onClose={() => setIsSuggestionModalOpen(false)}
					onCreated={handleSuggestionCreated}
				/>
			)}
		</div>
	);
}
