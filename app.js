var app = angular.module('noteNovaApp', []);

app.controller('NoteController', function ($scope, $window, $filter, $http) {

    // Core tags/moods
    $scope.tags = [
        { id: 'urgent', name: 'Urgent', defaultColor: '#EF5350' },
        { id: 'work', name: 'Work', defaultColor: '#42A5F5' },
        { id: 'personal', name: 'Personal', defaultColor: '#66BB6A' },
        { id: 'ideas', name: 'Ideas', defaultColor: '#FBC02D' }
    ];

    $scope.colors = ['#EF5350', '#42A5F5', '#66BB6A', '#FBC02D', '#AB47BC', '#FF7043', '#26A69A', '#8D6E63'];

    // UI State
    $scope.searchText = '';
    $scope.isEditing = false;
    $scope.currentNote = {};
    $scope.notes = [];

    // --- Dark Mode System ---
    $scope.isDarkMode = localStorage.getItem('noteNovaTheme') === 'dark';

    $scope.toggleTheme = function () {
        $scope.isDarkMode = !$scope.isDarkMode;
        localStorage.setItem('noteNovaTheme', $scope.isDarkMode ? 'dark' : 'light');
    };

    // --- Authentication System ---
    $scope.isLoggedIn = !!localStorage.getItem('noteNovaToken');
    $scope.currentUser = JSON.parse(localStorage.getItem('noteNovaUser')) || null;
    $scope.authMode = 'login'; // 'login' or 'register'
    $scope.authForm = {};
    $scope.authError = '';

    // Set auth header globally if logged in
    if ($scope.isLoggedIn) {
        $http.defaults.headers.common['Authorization'] = 'Bearer ' + localStorage.getItem('noteNovaToken');
    }

    $scope.submitAuth = function () {
        $scope.authError = '';
        var url = $scope.authMode === 'login' ? '/api/auth/login' : '/api/auth/register';

        $http.post(url, $scope.authForm, {
            headers: { "Content-Type": "application/json" }
        })
            .then(function (response) {
                var data = response.data;
                $scope.isLoggedIn = true;
                $scope.currentUser = data.user;

                localStorage.setItem('noteNovaToken', data.token);
                localStorage.setItem('noteNovaUser', JSON.stringify(data.user));

                $http.defaults.headers.common['Authorization'] = 'Bearer ' + data.token;

                // Clear form & fetch notes
                $scope.authForm = {};
                $scope.loadNotes();
            })
            .catch(function (error) {
                $scope.authError = error.data && error.data.msg ? error.data.msg : 'Authentication failed. Please try again.';
            });
    };

    $scope.logout = function () {
        $scope.isLoggedIn = false;
        $scope.currentUser = null;
        $scope.notes = [];
        localStorage.removeItem('noteNovaToken');
        localStorage.removeItem('noteNovaUser');
        delete $http.defaults.headers.common['Authorization'];
    };

    // --- Notes CRUD via API ---
    $scope.loadNotes = function () {
        if (!$scope.isLoggedIn) return;

        $http.get('/api/notes')
            .then(function (response) {
                $scope.notes = response.data;
                // Parse dates back
                $scope.notes.forEach(function (n) {
                    if (n.reminderDate) n.reminderDate = new Date(n.reminderDate);
                });
            })
            .catch(function (error) {
                console.error("Error loading notes", error);
                if (error.status === 401) $scope.logout(); // Token expired or invalid
            });
    };

    // Load notes on boot if already logged in
    if ($scope.isLoggedIn) {
        $scope.loadNotes();
    }

    $scope.onTagChange = function () {
        var tag = $scope.tags.find(function (t) { return t.id === $scope.currentNote.tagId; });
        if (tag) {
            $scope.currentNote.color = tag.defaultColor;
        }
    };

    $scope.submitNote = function () {
        if (!$scope.currentNote.title || !$scope.currentNote.description || !$scope.currentNote.tagId) {
            alert("Title, description, and tag are required.");
            return;
        }

        var payload = angular.copy($scope.currentNote);

        if ($scope.isEditing) {
            // Unify using Mongo _id conceptually, ensuring we grab correct string
            var noteId = $scope.currentNote._id || $scope.currentNote.id;
            payload.updatedAt = Date.now();

            $http.put('/api/notes/' + noteId, payload).then(function (response) {
                var index = $scope.notes.findIndex(function (n) { return (n._id || n.id) === noteId; });
                if (index !== -1) {
                    var updated = response.data;
                    if (updated.reminderDate) updated.reminderDate = new Date(updated.reminderDate);
                    $scope.notes[index] = updated;
                }
                $scope.resetForm();
            }).catch(function (err) {
                console.error("Error updating note", err);
                alert("Failed to update note");
            });
        } else {
            payload.createdAt = Date.now();
            payload.updatedAt = Date.now();

            $http.post('/api/notes', payload).then(function (response) {
                var newNote = response.data;
                if (newNote.reminderDate) newNote.reminderDate = new Date(newNote.reminderDate);
                $scope.notes.unshift(newNote); // Put at top directly in UI
                $scope.resetForm();
            }).catch(function (err) {
                console.error("Error creating note", err);
                alert("Failed to create note");
            });
        }
    };

    $scope.editNote = function (note) {
        $scope.isEditing = true;
        $scope.currentNote = angular.copy(note);
        if ($scope.currentNote.reminderDate) {
            $scope.currentNote.reminderDate = new Date($scope.currentNote.reminderDate);
        }
        $window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    $scope.deleteNote = function (id) {
        if ($window.confirm('Are you certain you want to delete this note? This action is permanent.')) {
            $http.delete('/api/notes/' + id).then(function () {
                $scope.notes = $scope.notes.filter(function (n) { return (n._id || n.id) !== id; });
                if ($scope.isEditing && ($scope.currentNote._id || $scope.currentNote.id) === id) {
                    $scope.resetForm();
                }
            }).catch(function (err) {
                console.error("Error deleting note", err);
                alert("Failed to delete note");
            });
        }
    };

    $scope.togglePin = function (note) {
        var noteId = note._id || note.id;
        var newPinnedState = !note.isPinned;

        $http.put('/api/notes/' + noteId, { isPinned: newPinnedState, updatedAt: Date.now() }).then(function (response) {
            note.isPinned = response.data.isPinned;
            note.updatedAt = response.data.updatedAt;
        }).catch(function (err) {
            console.error("Error toggling pin", err);
        });
    };

    $scope.resetForm = function () {
        $scope.isEditing = false;
        $scope.currentNote = {
            id: null,
            _id: null,
            title: '',
            description: '',
            tagId: '',
            color: $scope.colors[0],
            reminderDate: null,
            isPinned: false
        };
    };

    $scope.resetForm();

    // Map tag string keys to natural names
    $scope.getTagName = function (tagId) {
        var tag = $scope.tags.find(function (t) { return t.id === tagId; });
        return tag ? tag.name : 'Note';
    };

    $scope.getBadgeBg = function (color) {
        if (!color) return 'rgba(0,0,0,0.1)';
        color = color.trim();
        if (color.length === 7) {
            var r = parseInt(color.substring(1, 3), 16);
            var g = parseInt(color.substring(3, 5), 16);
            var b = parseInt(color.substring(5, 7), 16);
            return 'rgba(' + r + ',' + g + ',' + b + ',0.12)';
        }
        return color;
    };

    // Filter Logic Functions
    $scope.isDueTodayFilter = function (note) {
        if (!note.reminderDate) return false;
        var today = new Date();
        var reminder = new Date(note.reminderDate);
        return reminder.getDate() === today.getDate() &&
            reminder.getMonth() === today.getMonth() &&
            reminder.getFullYear() === today.getFullYear();
    };

    $scope.isPinnedFilter = function (note) {
        return note.isPinned && !$scope.isDueTodayFilter(note);
    };

    $scope.isOtherFilter = function (note) {
        return !note.isPinned && !$scope.isDueTodayFilter(note);
    };
});
