import {
	FeatureGroup,
	GeoJSON,
	Icon,
	LatLng,
	LeafletMap,
	Marker,
	Polyline,
	TileLayer,
	version,
} from "./leaflet.min.js";

window.gameData = {};
window.question = -1;

const mapIcon = new Icon({
	iconUrl: "/img/pin.png",
	// iconRetinaUrl: 'my-icon@2x.png',
	iconSize: [30, 30],
	iconAnchor: [15, 30],
});

const map = new LeafletMap("map", { zoomControl: false }).setView(
	[49.574, 30.827],
	6,
);

let layer = null;
if (localStorage.getItem("mode") !== "hard") {
	layer = new TileLayer(window.mapUrls.easy, {
		maxZoom: 19,
		attribution: `<a href="https://github.com/SMillerDev/de" target="_blank">de ${window.gameVersion}</a> | &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>`,
	});
} else {
	layer = new TileLayer(window.mapUrls.hard, {
		attribution: `<a href="https://github.com/SMillerDev/de" target="_blank">de ${window.gameVersion}</a> | Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community`,
	});
}
layer.addTo(map);

/**
 *
 * @param {string} path API path
 * @returns {object|null} Data from the API
 */
async function getData(path) {
	const url = `/api/v1/${path}`;
	try {
		const response = await fetch(url);
		if (!response.ok) {
			throw new Error(`Response status: ${response.status}`);
		}

		return await response.json();
	} catch (error) {
		console.error(error.message);
		return null;
	}
}

/** @param {boolean} show Show the button or not  */
function toggleButton(show) {
	document.querySelector(`article.prompt div`).style.display = show
		? "block"
		: "none";
}

/**
 * @param {string} Text to set in the main dialog
 */
function setDialogText(text) {
	document.querySelector(".prompt main p").innerHTML = text;
}

/**
 * @param {*} distance The distance to the item
 * @param {null} [name=null] The name of the item or null
 */
function distanceString(distance, name = null) {
	const suffix = name === null ? "" : "_named";
	if (distance === 0) {
		return getText(`location_found${suffix}`, name);
	}
	var unit = getText("unit_meters");
	if (distance > 1000) {
		distance = distance / 1000;
		unit = getText("unit_kilometers");
	}
	return getText(
		`distance_compound${suffix}`,
		Math.floor(distance),
		unit,
		name,
	);
}

/** @returns {object} Answers that were given */
function getAnswers() {
	const answerString = localStorage.getItem("answers") || "{}";
	return JSON.parse(answerString);
}

/**
 * Record the answer that was given
 * @param {number} distance Distance to the item
 * @param {LatLng} latlng Location
 */
function recordAnswer(distance, latlng) {
	const answers = getAnswers();
	fetch(
		`/api/v1/result?id=${getCurrentQuestionId()}&lat=${latlng.lat}&lng=${latlng.lng}`,
		{ method: "POST" },
	);
	answers[getCurrentQuestionId()] = {
		distance: distance,
		lat: latlng.lat,
		lng: latlng.lng,
	};
	localStorage.setItem("answers", JSON.stringify(answers));
}

/** @returns {number} Total distance of the answers */
function totalDistance() {
	var distance = 0;
	const answers = getAnswers();
	for (const id in answers) {
		distance = distance + answers[id].distance;
	}
	return distance;
}

function setProgress() {
	const score = document.querySelector("nav li.score");
	score.querySelector("progress").value =
		window.question === window.questionIds.length
			? window.question
			: window.question + 1;
	score.querySelector("progress").max = window.questionIds.length;

	const distance = Math.floor(totalDistance() / 1000);
	score.style.display = "block";
	score.querySelector("span").innerHTML = getText("distance_total", distance);
}

function drawLocation(location) {
	return new GeoJSON(location);
}

function drawPickDiff(target, pick) {
	const marker = new Marker(pick, { icon: mapIcon });
	const line = new Polyline([pick, target], { color: "grey", dashArray: "4" });
	return new FeatureGroup([line, marker]);
}

function onMapClick(e) {
	if (document.querySelector("article.prompt div").style.display !== "none") {
		return;
	}
	console.debug(`Clicked at ${e.latlng}`);
	const button = document.querySelector(`button.next`);
	button.innerHTML = getText("next_button_text");
	button.title = getText("next_button_title");
	const location = drawLocation(getCurrentQuestion().answer).addTo(map);
	if (location.getBounds().contains(e.latlng)) {
		setDialogText(distanceString(0));
		recordAnswer(0, e.latlng);
		toggleButton(true);

		return;
	}

	const center = location.getBounds().getCenter();
	const distance = e.latlng.distanceTo(center);
	const answerLayer = drawPickDiff(center, e.latlng);
	answerLayer.addLayer(location);
	answerLayer.addTo(map);
	map.flyToBounds(answerLayer);
	setDialogText(distanceString(distance));
	recordAnswer(distance, e.latlng);
	toggleButton(true);
}

function shouldRestart(date) {
	const dateStorage = localStorage.getItem("lastPlay");
	if (dateStorage == null) {
		return;
	}
	const playDate = new Date(`${date}T00:00:00Z`);
	const dataDate = new Date(dateStorage);
	if (playDate > dataDate) {
		localStorage.setItem("answers", "{}");
	}
}

function gameEnded() {
	if (window.question < window.questionIds.length - 1) {
		return false;
	}
	console.debug(`Marking end!`);
	document
		.querySelector("button.next")
		.removeEventListener("click", onNextClick);
	clearMap();
	const answerStrings = [];
	const answers = getAnswers();
	for (const id in window.gameData) {
		const gameAnswer = window.gameData[id].answer;
		const wikiUrl = Object.hasOwn(
			window.gameData[id].wikis,
			window.selectedLanguage,
		)
			? window.gameData[id].wikis[window.selectedLanguage]
			: "";
		const wikiTag =
			wikiUrl !== ""
				? ` - <a class="wiki secondary" rel="help" href="${wikiUrl}" hreflang="${window.selectedLanguage}" target="_blank">i</a>`
				: "";
		answerStrings.push(
			`${window.questionIds.indexOf(id) + 1}. ${distanceString(answers[id].distance, gameAnswer.properties.name)} ${wikiTag}<br/>`,
		);
		const location = drawLocation(gameAnswer);
		const answerLayer = drawPickDiff(
			location.getBounds().getCenter(),
			new LatLng(answers[id].lat, answers[id].lng),
		);
		answerLayer.addLayer(location);
		answerLayer.addTo(map);
	}
	map.fitBounds(baseLocation.getBounds());
	toggleButton(false);
	var distance = Math.floor(totalDistance() / 1000);

	let rating = getText("score_other", distance);
	const tryAgain = getText("score_try_again");
	if (distance === 0) {
		rating = getText("score_perfect", distance);
	} else if (distance < 25) {
		rating = getText("score_decent", distance);
	} else if (distance < 50) {
		rating = getText("score_medium", distance);
	}
	setDialogText(
		`<em>${rating}</em> ${tryAgain}<br/><br/> ${answerStrings.join("\n")}`,
	);
	const button = document.querySelector("button.next");
	button.innerHTML = getText("share_button_text");
	button.title = getText("share_button_title");

	toggleButton(true);
	button.addEventListener("click", async () => {
		const shareData = getShareData(distance);
		try {
			if (!navigator.canShare?.(shareData)) {
				navigator.clipboard.writeText(shareData.text);
				button.setAttribute("data-tooltip", getText("share_button_copied"));
				return;
			}
			await navigator.share(shareData);
		} catch (err) {
			console.error(`Error: ${err}`);
		}
	});
	return true;
}

/** @param {number} distance The distance to the answer */
function getShareData(distance) {
	const text = getText("share_text", distance, window.location.href);
	return {
		title: "🌍 Де...",
		text: text,
	};
}

/** @returns {string} Question ID */
function getCurrentQuestionId() {
	return window.questionIds[window.question];
}

/** @returns {object} Question data */
function getCurrentQuestion() {
	const key = getCurrentQuestionId();
	return window.gameData[key];
}

function clearMap() {
	map.eachLayer((layer) => {
		if (layer instanceof FeatureGroup) {
			layer.clearLayers();
			map.removeLayer(layer);
		}
	});
}

function initQuestion() {
	localStorage.setItem("lastPlay", new Date().toISOString());
	map.fitBounds(baseLocation.getBounds());
	toggleButton(false);
	setProgress();
	document.querySelector(".prompt main p").innerHTML =
		getCurrentQuestion().prompts[window.selectedLanguage];
}

async function onNextClick() {
	if (gameEnded()) {
		return;
	}
	window.question++;
	clearMap();
	initQuestion();
}
function isEasy() {
	return localStorage.getItem("mode") !== "hard";
}

function onDifficultyClick() {
	const easy = isEasy();
	switch (easy) {
		case false:
			localStorage.setItem("mode", "easy");
			break;
		default:
			localStorage.setItem("mode", "hard");
			break;
	}
	location.reload();
}

function initGame() {
	map.on("click", onMapClick);
	const temp = document.getElementsByTagName("template").item(0);
	const clon = temp.content.cloneNode(true);
	clon.querySelector("main p").innerHTML = getText("welcome_title");

	const next = clon.querySelector("button.next");
	next.innerHTML = getText("start_button_text");
	next.title = getText("start_button_title");
	next.addEventListener("click", onNextClick);

	const difficulty = document.querySelector("button.difficulty");
	difficulty.title = getText("difficulty_button_title");
	difficulty.innerHTML = isEasy() ? "🌐" : "🌍";
	difficulty.addEventListener("click", onDifficultyClick);

	const score = document.querySelector("li.score");
	score.title = getText("score_title");

	const progress = score.querySelector("progress");
	progress.value = 1;
	progress.max = 10;
	progress.title = getText("progress_title");

	document.getElementsByTagName("main").item(0).appendChild(clon);
}

/**
 * @param {string} id Id for the text
 * @param {...*} values The values to replace in the text
 */
function getText(id, ...values) {
	if (Object.hasOwn(window.messages, id) === false) {
		console.error("Failed to fetch translation for id: ", id);
		return id;
	}
	const item = window.messages[id];
	if (Object.hasOwn(item, selectedLanguage) === false) {
		console.error("Unexpected language for id: ", id);
		const languages = Object.keys(o).sort();
		return format(item[languages[0]], ...values);
	}

	return format(item[selectedLanguage], ...values);
}

function format(str, ...values) {
	return str.replace(/{(\d+)}/g, (match, index) =>
		typeof values[index] !== "undefined" ? values[index] : match,
	);
}

const base = await getData("base.geo.json");
const baseLocation = new GeoJSON(base);
map.fitBounds(baseLocation.getBounds());

const data = await getData("today.json");
if (data === null) {
	alert("failed to load data!");
}
shouldRestart(data.playDate);
initGame();
window.gameData = data.data;
window.questionIds = Object.getOwnPropertyNames(window.gameData);
if (window.questionIds.length === 0) {
	setDialogText(getText("no_questions"));
} else {
	const diff = window.questionIds.filter(
		(x) => !Object.getOwnPropertyNames(getAnswers()).includes(x),
	);
	if (diff.length === 0) {
		window.question = window.questionIds.length;
		gameEnded();
	}
}

setProgress();
