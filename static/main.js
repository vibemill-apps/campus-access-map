// Initialize Leaflet map centered on some default coordinates
const map = L.map('map').setView([40.7128, -74.0060], 16);

// Add OpenStreetMap tile layer
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

// Layer group to hold all markers
let markersLayer = L.layerGroup().addTo(map);

// Temporary marker for new point placement
let newPointMarker = null;

// Current points (for list)
let currentPoints = [];

// DOM elements
const pointsList = document.getElementById('point-items');
const emptyState = document.getElementById('empty-state');
const categoryFilter = document.getElementById('category-filter');
const toggleFormBtn = document.getElementById('toggle-form-btn');
const auditForm = document.getElementById('audit-form');
const latInput = document.getElementById('lat');
const lngInput = document.getElementById('lng');
const pointNameInput = document.getElementById('point-name');
const pointCategorySelect = document.getElementById('point-category');
const difficultyInput = document.getElementById('difficulty');
const descriptionInput = document.getElementById('description');
const photoUrlInput = document.getElementById('photo-url');
const submitBtn = document.getElementById('submit-point');
const formStatus = document.getElementById('form-status');

// Helper to map difficulty rating to a human-friendly label
function getDifficultyLabel(rating) {
    const labels = {
        1: 'Very Easy',
        2: 'Easy',
        3: 'Moderate',
        4: 'Difficult',
        5: 'Very Difficult'
    };
    return labels[rating] || '';
}

// Fetch points from API, optionally with category filter
async function fetchPoints(category = 'all') {
    let url = '/api/points';
    if (category !== 'all') {
        url += '?category=' + encodeURIComponent(category);
    }
    const response = await fetch(url);
    return response.json();
}

// Clear all markers from map and list
function clearMarkers() {
    markersLayer.clearLayers();
}

// Render points on map and in sidebar list
async function renderPoints() {
    const category = categoryFilter.value;
    const points = await fetchPoints(category);
    currentPoints = points;
    clearMarkers();
    pointsList.innerHTML = '';

    // Show/hide empty state message
    if (points.length === 0) {
        emptyState.style.display = 'block';
        if (category === 'all') {
            emptyState.textContent = 'No accessibility reports yet. Be the first to add one!';
        } else {
            emptyState.textContent = 'No features found for this category. Try selecting "All Features" or add a new one.';
        }
    } else {
        emptyState.style.display = 'none';
    }

    points.forEach(point => {
        // Add marker
        const marker = L.marker([point.latitude, point.longitude]).addTo(markersLayer);
        // Build popup content
        let popupHtml = `<strong>${point.name}</strong><br>`;
        popupHtml += `Category: ${point.category.replace('_', ' ')}<br>`;
        if (point.difficulty_rating) {
            const label = getDifficultyLabel(point.difficulty_rating);
            popupHtml += `Accessibility: ${'★'.repeat(point.difficulty_rating)}${'☆'.repeat(5 - point.difficulty_rating)} (${label})<br>`;
        }
        if (point.description) {
            popupHtml += `${point.description}<br>`;
        }
        if (point.photo_url) {
            popupHtml += `<img src="${point.photo_url}" alt="Photo" style="max-width:150px; margin-top:4px;">`;
        }
        marker.bindPopup(popupHtml);

        // Add list item
        const li = document.createElement('li');
        li.innerHTML = `
            <span class="point-name">${point.name}</span>
            <span class="point-category">${point.category.replace('_', ' ')}</span>
            ${point.difficulty_rating ? `<span class="point-rating">${'★'.repeat(point.difficulty_rating)}${'☆'.repeat(5 - point.difficulty_rating)} <small>${getDifficultyLabel(point.difficulty_rating)}</small></span>` : ''}
        `;
        li.addEventListener('click', () => {
            map.setView([point.latitude, point.longitude], 18);
            marker.openPopup();
        });
        pointsList.appendChild(li);
    });
}

// Filter change handler
categoryFilter.addEventListener('change', renderPoints);

// Toggle audit form visibility
toggleFormBtn.addEventListener('click', () => {
    if (auditForm.style.display === 'none' || auditForm.style.display === '') {
        auditForm.style.display = 'block';
        toggleFormBtn.textContent = 'Hide Report Form';
    } else {
        auditForm.style.display = 'none';
        toggleFormBtn.textContent = 'Report an Accessibility Feature';
    }
});

// Map click to set lat/lng and place temporary marker
map.on('click', function(e) {
    // Only act if the form is visible
    if (auditForm.style.display === 'block') {
        latInput.value = e.latlng.lat.toFixed(6);
        lngInput.value = e.latlng.lng.toFixed(6);
        // Remove previous temp marker
        if (newPointMarker) {
            map.removeLayer(newPointMarker);
            newPointMarker = null;
        }
        // Add a temporary marker (red circle) to indicate selected location
        newPointMarker = L.circleMarker([e.latlng.lat, e.latlng.lng], {
            color: 'red',
            fillColor: '#f03',
            fillOpacity: 0.5,
            radius: 8
        }).addTo(map).bindPopup('New report location').openPopup();
    }
});

// Submit new point
submitBtn.addEventListener('click', async () => {
    const lat = parseFloat(latInput.value);
    const lng = parseFloat(lngInput.value);
    if (isNaN(lat) || isNaN(lng)) {
        formStatus.textContent = 'Please click on the map to choose a location first.';
        return;
    }
    const name = pointNameInput.value.trim() || 'Unnamed Location';
    const category = pointCategorySelect.value;
    const difficulty = parseInt(difficultyInput.value, 10);
    const description = descriptionInput.value.trim();
    const photo_url = photoUrlInput.value.trim();

    const payload = {
        latitude: lat,
        longitude: lng,
        name: name,
        category: category,
        difficulty_rating: isNaN(difficulty) ? null : difficulty,
        description: description || null,
        photo_url: photo_url || null
    };

    try {
        formStatus.textContent = 'Adding your report…';
        const response = await fetch('/api/points', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Unknown error');
        }
        const newPoint = await response.json();
        formStatus.textContent = 'Report added successfully!';
        // Clear form
        latInput.value = '';
        lngInput.value = '';
        pointNameInput.value = '';
        descriptionInput.value = '';
        photoUrlInput.value = '';
        difficultyInput.value = '3';
        // Remove temp marker
        if (newPointMarker) {
            map.removeLayer(newPointMarker);
            newPointMarker = null;
        }
        // Re-render points with current category filter
        await renderPoints();
        // Optionally collapse form after success
        setTimeout(() => {
            auditForm.style.display = 'none';
            toggleFormBtn.textContent = 'Report an Accessibility Feature';
            formStatus.textContent = '';
        }, 2000);
    } catch (err) {
        formStatus.textContent = 'Something went wrong. Please try again.';
    }
});

// Initial load
renderPoints();
