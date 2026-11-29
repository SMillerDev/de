import {
	GeoJSON,
	Icon,
	LatLng,
	LeafletMap,
	Marker,
	Polyline,
  TileLayer,
	FeatureGroup
} from "leaflet";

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
  layer = new TileLayer("https://tiles.openstreetmap.org.ua/osm/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org.ua/copyright">OpenStreetMap</a>',
  })
} else {
  layer = new TileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
  })
}
layer.addTo(map);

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

function toggleButton(show) {
	document.querySelector(`article.prompt div`).style.display = show
		? "block"
		: "none";
}

function setDialogText(text) {
	document.querySelector(".prompt main p").innerHTML = text;
}

function distanceString(distance, name = null) {
	if (distance === 0) {
		return `🎉 You found ${name}!`;
	}
	var unit = getText("unit_meters");
	if (distance > 1000) {
		distance = distance / 1000;
		unit = getText("unit_kilometers");
  }
  if (name === null) {
    name = getText('location_reference');
	}
	return getText('distance_compound', Math.floor(distance), unit, name);
}

function getAnswers() {
	const answerString = localStorage.getItem("answers") || "{}";
	return JSON.parse(answerString);
}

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

function totalDistance() {
  var distance = 0;
	const answers = getAnswers();
	for (const id in answers) {
		distance = distance + answers[id].distance;
  }
  return distance;
}

function setProgress() {
	const progress = `${window.question === window.questionIds.length ? window.question : (window.question + 1)} / ${window.questionIds.length}`;
	document.querySelector("nav li.progress").innerHTML = progress;

	var distance = Math.floor(totalDistance() / 1000);
	document.querySelector("nav li.score").style.display = "block";
	document.querySelector("nav li.score").innerHTML = getText('distance_total', distance);
}

function drawLocation(location) {
	return new GeoJSON(location);
}

function drawPickDiff(target, pick) {
	let marker = new Marker(pick, { icon: mapIcon });
  let line = new Polyline([pick, target], { color: "grey", dashArray: "4" });
  return new FeatureGroup([line, marker]);
}

function onMapClick(e) {
	if (document.querySelector("article.prompt div").style.display !== "none") {
		return;
	}
	console.debug(`Clicked at ${e.latlng}`);
	const location = drawLocation(getCurrentQuestion().answer).addTo(map);
	if (location.getBounds().contains(e.latlng)) {
		setDialogText(distanceString(0));
		recordAnswer(0, e.latlng);
		toggleButton(true);

		return;
	}

	const center = location.getBounds().getCenter();
	const distance = e.latlng.distanceTo(center);
  let answerLayer = drawPickDiff(center, e.latlng);
  answerLayer.addLayer(location);
  answerLayer.addTo(map);
  map.flyToBounds(answerLayer)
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
  document.querySelector("button.next").removeEventListener("click", onNextClick);
	clearMap();
	const answerStrings = [];
	const answers = getAnswers();
	for (const id in window.gameData) {
    const gameAnswer = window.gameData[id].answer;
    let wikiUrl = Object.hasOwn(window.gameData[id].wikis, window.selectedLanguage) ? window.gameData[id].wikis[window.selectedLanguage] : '';
    let wikiTag = wikiUrl !== '' ? ` - <a class="wiki secondary" rel="help" href="${wikiUrl}" hreflang="${window.selectedLanguage}" target="_blank">i</a>` : '';
		answerStrings.push(
			`${window.questionIds.indexOf(id) + 1}. ${distanceString(answers[id].distance, gameAnswer.properties.name)} ${wikiTag}<br/>`,
		);
		const location = drawLocation(gameAnswer);
		let answerLayer = drawPickDiff(
			location.getBounds().getCenter(),
			new LatLng(answers[id].lat, answers[id].lng),
    );
    answerLayer.addLayer(location)
    answerLayer.addTo(map);
	}
	map.fitBounds(baseLocation.getBounds());
	toggleButton(false);
  var distance = Math.floor(totalDistance() / 1000);

  let rating = getText('score_other', distance);
  if (distance == 0) {
    rating = getText('score_perfect', distance);
  } else if (distance < 25) {
    rating = getText('score_decent', distance)
  } else if (distance < 50) {
    rating = getText('score_medium', distance)
  }
	setDialogText(
		`<em>${rating}</em><br/><br/> ${answerStrings.join("\n")}`,
  );
  document.querySelector("button.next").innerHTML = getText('share_title');
  toggleButton(true);
  document.querySelector("button.next").addEventListener("click", async () => {
    let shareData = {
      title: "🌍 Де...",
      text: rating,
      url: window.location.href,
    };
    try {
      if (!navigator.canShare || !navigator.canShare(shareData)) {
        navigator.clipboard.writeText(`${rating}\n\n${window.location.href}`);
        return;
      }
      await navigator.share(shareData);
    } catch (err) {
      console.error(`Error: ${err}`);
    }
  });
	return true;
}

function getCurrentQuestionId() {
	return window.questionIds[window.question];
}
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
	document.querySelector(".prompt main p").innerHTML = getCurrentQuestion().prompts[window.selectedLanguage];
}

async function onNextClick() {
	if (gameEnded()) {
		return;
	}
	window.question++;
	clearMap();
	initQuestion();
}function isEasy() {
  return localStorage.getItem("mode") !== "hard"
}

function onDifficultyClick() {
  let easy = isEasy();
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
  let temp = document.getElementsByTagName("template").item(0);
  let clon = temp.content.cloneNode(true);
  clon.querySelector('main p').innerHTML = getText('welcome_title');
  clon.querySelector('button.next').innerHTML = getText('next_title');

  document.getElementsByTagName("main").item(0).appendChild(clon);

  document.querySelector("button.difficulty").innerHTML = isEasy() ? "🌐" : "🌍"
  document.querySelector("button.difficulty").addEventListener("click", onDifficultyClick);
  document.querySelector("button.next").addEventListener("click", onNextClick);
}

function getText(id, ...values) {
  if (Object.hasOwn(window.messages, id) == false) {
    console.error("Failed to fetch translation for id: ", id)
    return id
  }
  const item = window.messages[id];
  if (Object.hasOwn(item, selectedLanguage) == false) {
    console.error("Unexpected language for id: ", id);
    let languages = Object.keys(o).sort();
    return format(item[languages[0]], ...values);
  }

  return format(item[selectedLanguage], ...values);
}

function format(str, ...values) {
  return str.replace(/{(\d+)}/g, function(match, index) {
    return typeof values[index] !== 'undefined' ? values[index] : match;
  });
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
	setDialogText('no_questions');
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
